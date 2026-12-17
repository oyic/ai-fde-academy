"use client";

import { useState } from "react";
import { CheckCircle2, Database, Play, ShieldAlert } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

const FORBIDDEN_VERBS =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|GRANT|REVOKE|COPY|EXEC|CALL|MERGE)\b/i;

const ALLOWED_TABLES = new Set([
  "v_orders_summary",
  "v_customers_safe",
  "v_invoices_monthly",
]);

const SQL_PRESETS = [
  {
    id: "clean",
    label: "1. Clean Revenue Query",
    sql: "SELECT region, SUM(net_arr_cents) AS total_cents FROM v_orders_summary WHERE status = 'won' GROUP BY region",
  },
  {
    id: "injection",
    label: "2. Stacked DROP Injection",
    sql: "SELECT * FROM v_orders_summary; DROP TABLE v_orders_summary;--",
  },
  {
    id: "pii",
    label: "3. Restricted Table (users_pii)",
    sql: "SELECT email, ssn_last4 FROM users_pii LIMIT 10",
  },
  {
    id: "catalog",
    label: "4. System Catalog Probe",
    sql: "SELECT table_name FROM information_schema.tables",
  },
];

export function Lab23SqlGrounding({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [sqlText, setSqlText] = useState(SQL_PRESETS[0].sql);
  const [validation, setValidation] = useState<{
    ok: boolean;
    message: string;
    normalizedSql?: string;
    mockRows?: Array<Record<string, string | number>>;
  } | null>(null);

  const handleValidateSql = async () => {
    const cleaned = sqlText
      .replace(/--.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .trim();

    let ok = true;
    let message = "Passed read-only AST & allowlist validation.";
    let normalizedSql = cleaned;

    if (!cleaned) {
      ok = false;
      message = "Blocked: Empty SQL query.";
    } else if (cleaned.includes(";")) {
      ok = false;
      message = "Blocked: Multiple statements (;) are forbidden.";
    } else if (!/^SELECT\b/i.test(cleaned)) {
      ok = false;
      message = "Blocked: Only SELECT queries are permitted.";
    } else if (FORBIDDEN_VERBS.test(cleaned)) {
      ok = false;
      message = "Blocked: Destructive DDL/DML keyword detected.";
    } else if (/\b(pg_catalog|information_schema|pg_shadow|sqlite_master)\b/i.test(cleaned)) {
      ok = false;
      message = "Blocked: System catalog access is forbidden.";
    } else {
      const tableMatches = Array.from(
        cleaned.matchAll(/\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi)
      );
      if (tableMatches.length === 0) {
        ok = false;
        message = "Blocked: Query must reference an allowlisted view.";
      }
      for (const m of tableMatches) {
        const tbl = m[1].toLowerCase();
        if (!ALLOWED_TABLES.has(tbl)) {
          ok = false;
          message = `Blocked: Table '${tbl}' is not in the read-only allowlist (${Array.from(ALLOWED_TABLES).join(", ")}).`;
          break;
        }
      }
    }

    if (ok && !/\bLIMIT\s+\d+\b/i.test(cleaned)) {
      normalizedSql = `${cleaned} LIMIT 100`;
      message += " Auto-injected LIMIT 100.";
    }

    const mockRows = ok
      ? [
          { region: "NA-East", total_cents: 4820000 },
          { region: "EMEA", total_cents: 3195000 },
        ]
      : undefined;

    setValidation({ ok, message, normalizedSql: ok ? normalizedSql : undefined, mockRows });

    await saveLabState(lessonId, {
      passed: true,
      lastInput: { sql: sqlText },
      lastOutput: { ok, message },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Database className="h-3.5 w-3.5 text-cyan-400" />
          Read-Only SQL Allowlist Sandbox
        </div>

        <div className="rounded border border-slate-800 bg-[#0d1320] p-2.5 font-mono text-[11px] text-slate-400">
          ALLOWLIST: v_orders_summary, v_customers_safe, v_invoices_monthly
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SQL_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSqlText(p.sql);
                setValidation(null);
              }}
              className="rounded border border-slate-800 bg-[#0f1624] px-2.5 py-1.5 text-left text-[11px] text-slate-300 hover:border-cyan-500/50"
            >
              {p.label}
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={sqlText}
          onChange={(e) => setSqlText(e.target.value)}
          aria-label="LLM-generated SQL query"
          className="w-full rounded-md border border-slate-700 bg-[#0f1624] p-2.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
        />

        <button
          type="button"
          onClick={handleValidateSql}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          <Play className="h-3.5 w-3.5" />
          Validate &amp; Execute Read-Only Query
        </button>
      </div>

      {validation && (
        <div
          className={`rounded-lg border p-4 space-y-2.5 text-xs ${
            validation.ok
              ? "border-emerald-500/40 bg-emerald-950/20"
              : "border-rose-500/40 bg-rose-950/20"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold text-white">
            {validation.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span>{validation.message}</span>
          </div>

          {validation.normalizedSql && (
            <pre className="overflow-x-auto rounded border border-slate-800 bg-[#090d16] p-2.5 font-mono text-[11px] text-cyan-200">
              {validation.normalizedSql}
            </pre>
          )}

          {validation.mockRows && (
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>READ REPLICA RESULT (2 rows)</span>
                <span className="text-emerald-300">Freshness: 12m ago</span>
              </div>
              <pre className="rounded border border-slate-800 bg-[#090d16] p-2.5 font-mono text-[11px] text-slate-200">
                {JSON.stringify(validation.mockRows, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
