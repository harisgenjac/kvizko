// Pokreće svako uzorno rješenje s njegovim podacima i primjerima, istim kodom kao u browseru
// (worker.js i supervise.js), samo u Node workeru umjesto Web Workera.
import { describe, expect, it } from "vitest";
import { Worker as NodeWorker } from "node:worker_threads";
import { QUESTION_BY_ID, ALL_QUESTIONS } from "./index";
import { RUNNABLE, type Runnable } from "./runnable";
import type { CodeQuestion } from "./types";
import { buildJob, TIMEOUT_MS, type RunEntry, type RunMessage } from "../runner/runCode";
import workerSource from "../runner/worker.js?raw";
import superviseSource from "../runner/supervise.js?raw";

// js/ts kod pitanja bez dugmeta "Pokreni" i razlog
const NOT_RUNNABLE: Record<string, string> = {
  "js-code-028": "moduli (dva fajla)",
  "ts-code-001": "samo tip",
  "ts-code-004": "samo tip",
  "ts-code-008": "samo tipovi",
  "ts-code-009": "React komponenta",
  "ts-code-010": "React komponenta",
  "ts-code-011": "Express ruta",
  "ts-code-012": "samo tip",
  "ts-code-020": "samo tipovi",
  "ts-code-022": "React komponenta",
  "ts-code-023": "React handler",
  "ts-code-024": "Express handler",
  "ts-code-025": "Zod i Express",
};

// Node worker nema self, addEventListener ni postMessage kao browser
const NODE_SHIM = `
const { parentPort } = require("node:worker_threads");
globalThis.self = globalThis;
self.postMessage = (m) => parentPort.postMessage(m);
self.addEventListener = (type, fn) => {
  if (type === "message") parentPort.on("message", (data) => fn({ data }));
  if (type === "error") process.on("uncaughtException", (error) => fn({ error, preventDefault() {} }));
  if (type === "unhandledrejection") process.on("unhandledRejection", (reason) => fn({ reason, preventDefault() {} }));
};
`;

type WebWorkerLike = { onmessage?: (e: { data: RunMessage }) => void; postMessage: (m: unknown) => void; terminate: () => void };
const superviseRun = new Function(`${superviseSource}; return superviseRun;`)() as (
  worker: WebWorkerLike, job: unknown, send: (m: RunMessage) => void, timeoutMs: number
) => void;

async function run(code: string, runnable: Runnable = {}, isTypeScript = false, timeoutMs = TIMEOUT_MS): Promise<RunEntry[]> {
  const job = await buildJob(code, runnable, isTypeScript);
  const node = new NodeWorker(NODE_SHIM + workerSource, { eval: true });
  const worker: WebWorkerLike = { postMessage: (m) => node.postMessage(m), terminate: () => void node.terminate() };
  node.on("message", (data: RunMessage) => worker.onmessage?.({ data }));
  return new Promise((resolve, reject) => {
    node.on("error", reject);
    const entries: RunEntry[] = [];
    superviseRun(worker, job, (m) => {
      if (m.kind !== "done") entries.push(m as RunEntry);
      if (m.kind === "done" || m.kind === "timeout" || m.kind === "failed") resolve(entries);
    }, timeoutMs);
  });
}
const text = async (...args: Parameters<typeof run>) => (await run(...args)).map((e) => e.text);

describe("podaci za Pokreni", () => {
  it("svako js/ts kod pitanje ima podatke ili razlog zašto nema dugme", () => {
    const ids = ALL_QUESTIONS.filter((q) => q.type === "code" && (q.sectionId === "js" || q.sectionId === "ts")).map((q) => q.id);
    expect([...Object.keys(RUNNABLE), ...Object.keys(NOT_RUNNABLE)].sort()).toEqual(ids.sort());
  });

  it.concurrent.each(Object.keys(RUNNABLE))("uzorno rješenje radi: %s", async (id) => {
    const q = QUESTION_BY_ID[id] as CodeQuestion;
    const runnable = RUNNABLE[id]!;
    const entries = await run(q.solution, runnable, q.sectionId === "ts");
    if (process.env.SHOW_RUNS) console.log(id + "\n" + entries.map((e) => `  [${e.kind}] ${e.label ? e.label + " → " : ""}${e.text}`).join("\n"));
    expect(entries.length).toBeGreaterThan(0);
    // js-code-010 namjerno ispiše grešku preko console.error
    const bad = entries.filter((e) => ["throw", "timeout", "failed", "limit"].includes(e.kind) || (e.kind === "error" && id !== "js-code-010"));
    expect(bad).toEqual([]);
    const expectedThrows = (runnable.examples ?? []).filter((e) => typeof e !== "string" && e.throws).length;
    expect(entries.filter((e) => e.kind === "result" && e.text.startsWith("baca grešku: "))).toHaveLength(expectedThrows);
  });
});

describe("runner", () => {
  it("sintaksna greška (JS i TS)", async () => {
    const [entry, ...rest] = await run("function f( {");
    expect(entry.kind).toBe("error");
    expect(entry.text).toMatch(/^SyntaxError: /);
    expect(rest).toEqual([]);
    await expect(run("let x: = 5;", {}, true)).rejects.toThrow(/red 1/);
    // višak zagrada ne smije "pobjeći" iz funkcije u kojoj se kod izvršava
    expect((await text("})(); (async () => {"))[0]).toMatch(/^SyntaxError: /);
  });

  it("greška pri izvršavanju: ispis prije nje ostaje", async () => {
    expect(await run('console.log("prije"); null.x; console.log("poslije");')).toMatchObject([
      { kind: "log", text: "prije" },
      { kind: "error", text: expect.stringMatching(/^TypeError: /) },
    ]);
  });

  it("beskonačna petlja se prekine, i kad stalno ispisuje", async () => {
    const [quiet, noisy] = await Promise.all([
      run("while (true) {}", {}, false, 500),
      run("let i = 0; while (true) console.log(i++);", {}, false, 500),
    ]);
    expect(quiet).toEqual([{ kind: "timeout", text: "Prekinuto: kod se izvršava predugo" }]);
    expect(noisy).toHaveLength(202); // 200 redova + poruka o dužini + prekid
    expect(noisy.at(-1)?.kind).toBe("timeout");
  });

  it("varijabla iz setupa se smije ponovo deklarisati (const, let i var)", async () => {
    for (const kind of ["const", "let", "var"]) {
      const entries = await run(`${kind} products = [1];`, { setup: "const products = [];", examples: ["products"] });
      expect(entries).toEqual([{ kind: "result", label: "products", text: "[1]" }]);
    }
  });

  it("async: tajmeri, neuhvaćene greške i nesačekan Promise", async () => {
    expect(await text('setTimeout(() => console.log("b"), 80); console.log("a");')).toEqual(["a", "b"]);
    expect(await run('Promise.reject(new Error("pad"));')).toEqual([{ kind: "error", text: "Error: pad" }]);
    expect(await run('setTimeout(() => { throw new Error("kasno"); }, 10);')).toEqual([{ kind: "error", text: "Error: kasno" }]);
    expect((await text("const x = Promise.resolve(1);", { showVariables: true }))[0]).toMatch(/^Promise/);
  });

  it("kad ime nije propisano: varijable, sam izraz i zadnja funkcija", async () => {
    expect(await run("[1, 2].map((n) => n * 2);", { showVariables: true })).toEqual([{ kind: "result", label: "rezultat", text: "[2, 4]" }]);
    expect(await run("export const moja = (s: string) => s.length;", { examples: ['$fn("abc")'] }, true)).toEqual([
      { kind: "result", label: 'moja("abc")', text: "3" },
    ]);
  });

  it("čitljiv ispis objekata, nizova, Set, Map i tabele", async () => {
    expect(await text(`
      console.log("tekst", 1, null, undefined, { a: "x", "b-c": [1, { d: true }] });
      console.log(new Set([1, "a"]), new Map([["k", { v: 1 }]]));
      const o = {}; o.self = o; console.log(o);
      console.log([]); console.log({});
      console.log(Array.from({ length: 150 }, (_, i) => i).length, new Date(0));
    `)).toEqual([
      'tekst 1 null undefined { a: "x", "b-c": [1, { d: true }] }',
      'Set(2) { 1, "a" } Map(1) { "k" => { v: 1 } }',
      "{ self: [kružna referenca] }",
      "[]",
      "{}",
      "150 1970-01-01T00:00:00.000Z",
    ]);
    const [table] = await run('console.table([{ id: 1, name: "Miš" }, { id: 2, name: "Laptop" }]);');
    expect(table).toEqual({ kind: "table", text: '# │ id │ name\n──┼────┼─────────\n0 │ 1  │ "Miš"\n1 │ 2  │ "Laptop"' });
    expect((await text('console.log("x".repeat(100000));'))[0].length).toBeLessThan(5000);
  });
});
