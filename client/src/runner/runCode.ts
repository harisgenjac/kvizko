// Pokretanje koda iz kod pitanja, samo u browseru. Kod radi u Web Workeru unutar iframea sa
// sandbox="allow-scripts" (bez allow-same-origin) i CSP-om bez mreže: ne može do aplikacije,
// kolačića ni API-ja.
import type { Example, Runnable } from "../content/runnable";
import workerSource from "./worker.js?raw";
import superviseSource from "./supervise.js?raw";

export const TIMEOUT_MS = 3000;
const LOAD_TIMEOUT_MS = 10_000; // ako se iframe ili worker uopšte ne javi

export type RunEntry = {
  kind: "log" | "warn" | "error" | "table" | "result" | "throw" | "limit" | "timeout" | "failed";
  text: string;
  label?: string; // poziv, za "result" i "throw"
};
export type RunMessage = RunEntry | { kind: "ready" } | { kind: "done" };
export type RunJob = { code: string; setup: string; examples: string; expression: boolean };

const TOP_LEVEL_VARIABLE = /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
const TOP_LEVEL_FUNCTION =
  /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\b\s*)?(?:function\b|\(|[A-Za-z_$][\w$]*\s*=>)/gm;

// Uklanja tipove (ne provjerava ih). Sucrase se učita tek pri prvom pokretanju TS koda.
async function toJavaScript(code: string, isTypeScript: boolean): Promise<string> {
  let js = code;
  if (isTypeScript) {
    const { transform } = await import("sucrase");
    try {
      js = transform(code, { transforms: ["typescript"], disableESTransforms: true }).code;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new SyntaxError(message.replace(/\((\d+):(\d+)\)$/, "(red $1, kolona $2)"));
    }
  }
  // "export function ..." je u redu u modulu, a ovdje se kod izvršava unutar funkcije
  return js.replace(/^export\s+(?:default\s+)?(?=(?:async|function|const|let|var|class)\b)/gm, "");
}

// Od korisnikovog koda i podataka pitanja napravi posao za worker (baca SyntaxError za neispravan TS)
export async function buildJob(code: string, runnable: Runnable, isTypeScript: boolean): Promise<RunJob> {
  const js = await toJavaScript(code, isTypeScript);
  const setup = runnable.setup ?? "";
  const lines = [runnable.before ?? ""];
  const show = (label: string, body: string, throws = false) =>
    lines.push(`await $show(${JSON.stringify(label)}, async () => [${body}], ${throws});`);

  let expression = false;
  if (runnable.showVariables) {
    const inSetup = new Set([...setup.matchAll(TOP_LEVEL_VARIABLE)].map((m) => m[1]));
    const names = new Set([...js.matchAll(TOP_LEVEL_VARIABLE)].map((m) => m[1]).filter((n) => !inSetup.has(n)));
    for (const name of names) show(name, `typeof ${name} === "undefined" ? undefined : ${name}`);
    expression = names.size === 0;
  }

  const lastFunction = [...js.matchAll(TOP_LEVEL_FUNCTION)].map((m) => m[1] ?? m[2]).at(-1);
  for (const example of runnable.examples ?? []) {
    const { code: call, label = call, throws }: Exclude<Example, string> = typeof example === "string" ? { code: example } : example;
    if (call.includes("$fn") && !lastFunction) continue;
    const fill = (s: string) => s.replaceAll("$fn", lastFunction ?? "");
    // Obična varijabla se ne čeka (await), da se vidi ako je u njoj ostao Promise
    show(fill(label), /^[\w$]+$/.test(call) ? call : `await (${fill(call)})`, throws);
  }
  return { code: js, setup, examples: lines.join("\n"), expression };
}

// Tekst unutar <script>: "<" se mijenja da "</script>" u kodu ne zatvori tag
const inScript = (value: string) => JSON.stringify(value).replaceAll("<", "\\u003c");

function sandboxHtml() {
  return `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:">
<script>
${superviseSource}
addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const url = URL.createObjectURL(new Blob([${inScript(workerSource)}], { type: "text/javascript" }));
  superviseRun(new Worker(url), e.data, (m) => parent.postMessage(m, "*"), ${TIMEOUT_MS});
}, { once: true });
</script>`;
}

// Pokreće posao i javlja ispis red po red. Vraća funkciju koja sve prekine i ukloni.
export function startRun(job: RunJob, onEntry: (entry: RunEntry) => void, onEnd: () => void): () => void {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  iframe.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  iframe.srcdoc = sandboxHtml();

  function stop() {
    clearTimeout(fallback);
    window.removeEventListener("message", onMessage);
    iframe.remove();
  }
  function onMessage(e: MessageEvent<RunMessage>) {
    if (e.source !== iframe.contentWindow) return;
    const message = e.data;
    if (message.kind !== "ready" && message.kind !== "done") onEntry(message);
    if (message.kind === "done" || message.kind === "timeout" || message.kind === "failed") {
      stop();
      onEnd();
    }
  }
  const fallback = setTimeout(() => {
    stop();
    onEntry({ kind: "failed", text: "Pokretanje nije uspjelo. Pokušaj ponovo." });
    onEnd();
  }, LOAD_TIMEOUT_MS);

  window.addEventListener("message", onMessage);
  iframe.addEventListener("load", () => iframe.contentWindow?.postMessage(job, "*"), { once: true });
  document.body.appendChild(iframe);
  return stop;
}
