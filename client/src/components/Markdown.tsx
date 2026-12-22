import clsx from "clsx";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./CodeBlock";

// Prepoznaje oznake "Zapamti:", "Pažnja:", "Savjet:" na početku citata (>)
function calloutStyle(text: string) {
  if (/^\s*(Pažnja|Upozorenje)/i.test(text)) return { cls: "border-amber-400 bg-amber-50 dark:bg-amber-950/40", icon: "⚠️" };
  if (/^\s*Zapamti/i.test(text)) return { cls: "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40", icon: "🧠" };
  if (/^\s*Savjet/i.test(text)) return { cls: "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40", icon: "💡" };
  return { cls: "border-slate-300 bg-slate-100 dark:bg-slate-900", icon: "" };
}

function textOf(node: unknown): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: unknown } }).props.children);
  }
  return "";
}

export function Markdown({ children, compact, className }: { children: string; compact?: boolean; className?: string }) {
  return (
    <div className={clsx("md", compact && "md-compact", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className: cls, children: code, ...rest }) {
            const match = /language-(\w+)/.exec(cls ?? "");
            const text = String(code ?? "");
            const isBlock = match || text.includes("\n");
            if (!isBlock) return <code {...rest}>{code}</code>;
            return <CodeBlock code={text.replace(/\n$/, "")} language={match?.[1] ?? "text"} />;
          },
          pre({ children: inner }) {
            return <>{inner}</>;
          },
          table({ children: inner }) {
            return (
              <div className="table-wrap">
                <table>{inner}</table>
              </div>
            );
          },
          blockquote({ children: inner }) {
            const style = calloutStyle(textOf(inner));
            return (
              <div className={clsx("rounded-xl border-l-4 px-4 py-3 text-[15px] [&>*+*]:mt-2", style.cls)}>
                {style.icon && <span className="float-left mr-2">{style.icon}</span>}
                {inner}
              </div>
            );
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
