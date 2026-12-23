import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

const CODE = "function f() {\n  if (x) {\n\treturn 1;\n  }\n}\n";

function stubDocument(execResult: boolean) {
  const area = { value: "", style: {}, focus: vi.fn(), setSelectionRange: vi.fn(), remove: vi.fn() };
  const previous = { focus: vi.fn() };
  const execCommand = vi.fn(() => execResult);
  vi.stubGlobal("document", { activeElement: previous, createElement: () => area, body: { appendChild: vi.fn() }, execCommand });
  return { area, previous, execCommand };
}

afterEach(() => vi.unstubAllGlobals());

describe("copyText", () => {
  it("kopira tačan tekst preko Clipboard API-ja", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await copyText(CODE)).toBe(true);
    expect(writeText).toHaveBeenCalledWith(CODE);
  });

  it("bez Clipboard API-ja koristi rezervni način i vraća fokus", async () => {
    vi.stubGlobal("navigator", {});
    const { area, previous, execCommand } = stubDocument(true);
    expect(await copyText(CODE)).toBe(true);
    expect(area.value).toBe(CODE);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(area.remove).toHaveBeenCalled();
    expect(previous.focus).toHaveBeenCalled();
  });

  it("koristi rezervni način i kad Clipboard API odbije, a javlja neuspjeh ako ni on ne radi", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    const { execCommand } = stubDocument(false);
    expect(await copyText(CODE)).toBe(false);
    expect(execCommand).toHaveBeenCalled();
  });
});
