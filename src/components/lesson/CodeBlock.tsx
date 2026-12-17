"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { CodeSnippet } from "@/types/curriculum";

export function CodeBlock({ snippet }: { snippet: CodeSnippet }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b101b] overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0f1624] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
            {snippet.language}
          </span>
          <span className="text-xs font-medium text-slate-200">{snippet.title}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="px-4 py-2 text-xs text-slate-400 border-b border-slate-800/60 bg-[#0d1320]">
        {snippet.caption}
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
        <code>{snippet.code}</code>
      </pre>
    </div>
  );
}
