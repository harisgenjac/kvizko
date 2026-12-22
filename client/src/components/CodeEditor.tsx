import { useMemo, useRef } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { javascript } from "@codemirror/lang-javascript";
import { sql } from "@codemirror/lang-sql";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { oneDark } from "@codemirror/theme-one-dark";
import type { CodeLang } from "../content/types";
import { useIsDark, useSettings } from "../context/SettingsContext";

// Simboli koje je teško kucati na mobilnoj tastaturi
const SYMBOLS: Record<string, string[]> = {
  default: ["{ }", "( )", "[ ]", "=>", ";", ".", "=", "\"", "'", "`", "${ }", "<", ">", "!", "&&", "||", "?", ":", "_", "⇥"],
  sql: ["( )", "*", ",", ";", "'", "=", "<", ">", "%", ".", "_", "⇥"],
  html: ["< >", "</ >", "=", "\"", "{ }", ":", ";", ".", "#", "-", "⇥"],
  css: ["{ }", ":", ";", ".", "#", "-", "( )", "%", ">", "*", "⇥"],
};

function langExtension(lang: CodeLang) {
  switch (lang) {
    case "sql": return sql();
    case "html": return html();
    case "css": return css();
    case "typescript": return javascript({ typescript: true });
    case "tsx": return javascript({ typescript: true, jsx: true });
    default: return javascript();
  }
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  lang: CodeLang;
  readOnly?: boolean;
  placeholder?: string;
};

export function CodeEditor({ value, onChange, lang, readOnly, placeholder }: Props) {
  const viewRef = useRef<EditorView | null>(null);
  const dark = useIsDark();
  const { codeFontSize } = useSettings();

  const extensions = useMemo(
    () => [
      langExtension(lang),
      EditorView.lineWrapping,
      EditorView.theme({ "&": { fontSize: `${codeFontSize}px` }, ".cm-content": { padding: "10px 0" } }),
    ],
    [lang, codeFontSize]
  );

  const symbols = SYMBOLS[lang === "sql" || lang === "html" || lang === "css" ? lang : "default"];

  // Ubaci simbol na mjesto kursora; za parove ("( )") kursor ide u sredinu
  function insert(symbol: string) {
    const view = viewRef.current;
    if (!view) return;
    let text = symbol;
    let cursorOffset: number;
    if (symbol === "⇥") {
      text = "  ";
      cursorOffset = 2;
    } else if (symbol.includes(" ") && symbol.length > 2) {
      const [open, close] = symbol.split(" ");
      text = open + close;
      cursorOffset = open.length;
    } else {
      cursorOffset = text.length;
    }
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + cursorOffset },
      scrollIntoView: true,
    });
    view.focus();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700">
      <CodeMirror
        value={value}
        onChange={onChange}
        extensions={extensions}
        theme={dark ? oneDark : "light"}
        readOnly={readOnly}
        editable={!readOnly}
        placeholder={placeholder}
        minHeight="96px"
        maxHeight="45dvh"
        basicSetup={{
          lineNumbers: true,
          foldGutter: false,
          highlightActiveLine: !readOnly,
          autocompletion: true,
          closeBrackets: true,
          bracketMatching: true,
          indentOnInput: true,
          tabSize: 2,
        }}
        onCreateEditor={(view) => { viewRef.current = view; }}
      />
      {!readOnly && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200 bg-slate-100 p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {symbols.map((s) => (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              // onMouseDown + preventDefault: editor ne gubi fokus (tastatura ostaje otvorena)
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(s)}
              className="min-h-10 min-w-10 shrink-0 rounded-lg bg-white px-2.5 font-mono text-sm font-semibold text-slate-700 shadow-sm active:bg-indigo-100 dark:bg-slate-800 dark:text-slate-200"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
