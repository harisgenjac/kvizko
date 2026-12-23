// Kod koji se izvršava u Web Workeru unutar izolovanog iframea (vidi runCode.ts).
// Učitava se kao tekst (?raw), pa ne smije uvoziti druge fajlove.
(() => {
  const MAX_ENTRIES = 200;
  const MAX_CHARS = 20000;
  const MAX_ENTRY_CHARS = 4000;
  const MAX_ITEMS = 100;
  const MAX_DEPTH = 5;
  const LINE_WIDTH = 60;

  const post = self.postMessage.bind(self);
  const realSetTimeout = self.setTimeout.bind(self);

  // ---------- Ispis vrijednosti ----------

  function errorText(err) {
    if (err instanceof Error) return `${err.name}: ${err.message}`;
    return format(err);
  }

  function wrap(open, items, close, indent) {
    if (items.length === 0) return open + close;
    const line = `${open} ${items.join(", ")} ${close}`.replace(/^\[ (.*) \]$/s, "[$1]");
    if (line.length <= LINE_WIDTH && !line.includes("\n")) return line;
    const pad = "  ".repeat(indent + 1);
    return `${open}\n${items.map((i) => pad + i).join(",\n")}\n${"  ".repeat(indent)}${close}`;
  }

  function limited(list, total, render) {
    const out = list.slice(0, MAX_ITEMS).map(render);
    if (total > MAX_ITEMS) out.push(`… još ${total - MAX_ITEMS}`);
    return out;
  }

  function format(value, depth = 0, seen = []) {
    if (typeof value === "string") return JSON.stringify(value.length > MAX_ENTRY_CHARS ? value.slice(0, MAX_ENTRY_CHARS) + "…" : value);
    if (typeof value === "bigint") return `${value}n`;
    if (Object.is(value, -0)) return "-0";
    if (typeof value === "function") {
      const kind = /^class\b/.test(Function.prototype.toString.call(value)) ? "Class" : "Function";
      return `[${kind}: ${value.name || "anonimna"}]`;
    }
    if (typeof value !== "object" || value === null) return String(value);
    if (seen.includes(value)) return "[kružna referenca]";
    if (value instanceof Error) return errorText(value);
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
    if (value instanceof RegExp) return String(value);
    if (value instanceof Promise) return "Promise (nije sačekan: fali await?)";

    const isList = Array.isArray(value) || (ArrayBuffer.isView(value) && !(value instanceof DataView));
    if (depth >= MAX_DEPTH) return isList ? "[…]" : "{…}";
    const next = [...seen, value];
    const inner = (v) => format(v, depth + 1, next);

    if (isList) {
      const prefix = Array.isArray(value) ? "" : `${value.constructor.name} `;
      return prefix + wrap("[", limited(Array.from(value.slice(0, MAX_ITEMS)), value.length, inner), "]", depth);
    }
    if (value instanceof Set) {
      return `Set(${value.size}) ` + wrap("{", limited([...value], value.size, inner), "}", depth);
    }
    if (value instanceof Map) {
      return `Map(${value.size}) ` + wrap("{", limited([...value], value.size, ([k, v]) => `${inner(k)} => ${inner(v)}`), "}", depth);
    }
    const keys = Object.keys(value);
    const name = Object.getPrototypeOf(value)?.constructor?.name;
    const prefix = name && name !== "Object" ? `${name} ` : "";
    const pairs = limited(keys, keys.length, (k) => {
      const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `${key}: ${inner(value[k])}`;
    });
    return prefix + wrap("{", pairs, "}", depth);
  }

  // Getter ili Proxy korisnika može baciti grešku i pri samom ispisu
  function safeFormat(value) {
    try {
      return format(value);
    } catch (err) {
      return `[ne može se prikazati: ${err?.message ?? "greška"}]`;
    }
  }

  function tableText(data) {
    if (typeof data !== "object" || data === null) return safeFormat(data);
    const entries = Object.entries(data).slice(0, MAX_ITEMS);
    const isRow = (v) => typeof v === "object" && v !== null;
    const columns = [...new Set(entries.flatMap(([, row]) => (isRow(row) ? Object.keys(row) : [])))];
    const hasValues = entries.some(([, row]) => !isRow(row));
    const cell = (v) => safeFormat(v).replace(/\s*\n\s*/g, " ");
    const rows = [
      ["#", ...columns, ...(hasValues ? ["vrijednost"] : [])],
      ...entries.map(([key, row]) => [
        key,
        ...columns.map((c) => (isRow(row) && c in row ? cell(row[c]) : "")),
        ...(hasValues ? [isRow(row) ? "" : cell(row)] : []),
      ]),
    ];
    const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
    const lines = rows.map((r) => r.map((c, i) => c.padEnd(widths[i])).join(" │ ").trimEnd());
    lines.splice(1, 0, widths.map((w) => "─".repeat(w)).join("─┼─"));
    return lines.join("\n");
  }

  // ---------- Slanje ispisa (ograničeno, da beskonačna petlja ne zatrpa stranicu) ----------

  let entries = 0;
  let chars = 0;
  let limitReached = false;
  let lastActivity = 0;

  function emit(kind, text, label) {
    lastActivity++;
    if (limitReached) return;
    if (entries >= MAX_ENTRIES || chars >= MAX_CHARS) {
      limitReached = true;
      post({ kind: "limit", text: "Ispis je predugačak, ostatak nije prikazan." });
      return;
    }
    const short = text.length > MAX_ENTRY_CHARS ? text.slice(0, MAX_ENTRY_CHARS) + "…" : text;
    entries++;
    chars += short.length;
    post({ kind, text: short, label });
  }

  const print = (kind) => (...args) => {
    if (limitReached) return;
    emit(kind, args.map((a) => (typeof a === "string" ? a : a instanceof Error ? errorText(a) : safeFormat(a))).join(" "));
  };
  const log = print("log");
  const methods = {
    log, info: log, debug: log, dir: (value) => log(value), group: log,
    warn: print("warn"),
    error: print("error"),
    table: (data) => { if (!limitReached) emit("table", tableText(data)); },
    assert: (ok, ...args) => { if (!ok) methods.error("Assertion failed:", ...args); },
  };
  self.console = new Proxy(methods, { get: (target, key) => target[key] ?? (() => {}) });

  // ---------- Tajmeri: čekamo ih da se vidi i ispis nakon setTimeout-a ----------

  const pending = new Set();
  self.setTimeout = (fn, ms, ...args) => {
    const id = realSetTimeout(() => {
      pending.delete(id);
      lastActivity++;
      fn(...args);
    }, ms);
    pending.add(id);
    return id;
  };
  const realSetInterval = self.setInterval.bind(self);
  self.setInterval = (fn, ms, ...args) => {
    const id = realSetInterval(fn, ms, ...args);
    pending.add(id);
    return id;
  };
  for (const name of ["clearTimeout", "clearInterval"]) {
    const real = self[name].bind(self);
    self[name] = (id) => {
      pending.delete(id);
      real(id);
    };
  }

  // Gotovo je kad nema aktivnih tajmera i kad se 50 ms ništa novo ne desi
  function finishWhenIdle() {
    const before = lastActivity;
    realSetTimeout(() => {
      if (pending.size === 0 && lastActivity === before) post({ kind: "done" });
      else finishWhenIdle();
    }, 50);
  }

  // ---------- Pokretanje ----------

  self.addEventListener("error", (e) => {
    e.preventDefault();
    emit("error", errorText(e.error ?? e.message));
  });
  self.addEventListener("unhandledrejection", (e) => {
    e.preventDefault();
    emit("error", errorText(e.reason));
  });

  const AsyncFunction = (async () => {}).constructor;

  // Poziv iz primjera. fn vraća [vrijednost], pa se Promise u varijabli ne sačeka prešutno.
  async function show(label, fn, throws) {
    try {
      const [value] = await fn();
      emit("result", safeFormat(value), label);
    } catch (err) {
      emit(throws ? "result" : "throw", `${throws ? "baca grešku: " : ""}${errorText(err)}`, label);
    }
  }

  function compile(job) {
    if (job.expression) {
      try {
        const source = `"use strict"; return (\n${job.code.trim().replace(/;$/, "")}\n)`;
        new AsyncFunction(source);
        return new AsyncFunction("$show", `"use strict";\n${job.setup}\nawait $show("rezultat", async () => [await (async () => { ${source} })()]);`);
      } catch { /* nije samo izraz: pokreni normalno */ }
    }
    // Prvo samo korisnikov kod: greška u sintaksi je onda sigurno njegova (npr. višak zagrada)
    new AsyncFunction(`"use strict";\n${job.code}\n`);
    // Setup je u vanjskoj funkciji, a kod u unutrašnjoj: ista varijabla u oba nije greška
    return new AsyncFunction(
      "$show",
      `"use strict";\n${job.setup}\nawait (async () => {\n${job.code}\n;await (async () => {\n${job.examples}\n})();\n})();`
    );
  }

  self.addEventListener("message", async (e) => {
    try {
      await compile(e.data)(show);
    } catch (err) {
      emit("error", errorText(err));
    }
    finishWhenIdle();
  });
  post({ kind: "ready" });
})();
