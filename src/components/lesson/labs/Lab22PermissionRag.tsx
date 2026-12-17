"use client";

import { useState } from "react";
import { CheckCircle2, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

type Role = "viewer" | "editor" | "admin";
type Tenant = "acme" | "globex";

interface DocRecord {
  id: string;
  tenant: Tenant;
  allowedRoles: Role[];
  title: string;
  snippet: string;
  score: number;
}

const CORPUS: DocRecord[] = [
  {
    id: "doc-1",
    tenant: "globex",
    allowedRoles: ["admin"],
    title: "Globex 2026 Executive Comp Bands",
    snippet: "VP base comp range $280k–$340k + 0.4% equity.",
    score: 0.94,
  },
  {
    id: "doc-2",
    tenant: "acme",
    allowedRoles: ["admin"],
    title: "Acme Project Falcon Restructuring",
    snippet: "Confidential Q1 headcount plan for EMEA warehouse.",
    score: 0.91,
  },
  {
    id: "doc-3",
    tenant: "acme",
    allowedRoles: ["editor", "admin"],
    title: "Acme Customer SLA Escalation Playbook",
    snippet: "Editors can update SLA tier exceptions in Zendesk.",
    score: 0.87,
  },
  {
    id: "doc-4",
    tenant: "acme",
    allowedRoles: ["viewer", "editor", "admin"],
    title: "Acme Engineering Onboarding Guide",
    snippet: "How to set up local dev containers and VPN access.",
    score: 0.82,
  },
  {
    id: "doc-5",
    tenant: "globex",
    allowedRoles: ["viewer", "editor", "admin"],
    title: "Globex Public Product FAQ",
    snippet: "Standard warranty coverage is 24 months.",
    score: 0.79,
  },
];

export function Lab22PermissionRag({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [tenant, setTenant] = useState<Tenant>("acme");
  const [role, setRole] = useState<Role>("viewer");
  const [filterMode, setFilterMode] = useState<"pre" | "post">("pre");
  const [results, setResults] = useState<{
    returned: DocRecord[];
    leakedCount: number;
    recallCollapsed: boolean;
  } | null>(null);

  const handleSimulate = async () => {
    let returned: DocRecord[] = [];
    let leakedCount = 0;
    let recallCollapsed = false;

    if (filterMode === "pre") {
      // Pre-retrieval metadata filter: tenant AND role enforced before top-3
      returned = CORPUS.filter(
        (d) => d.tenant === tenant && d.allowedRoles.includes(role)
      )
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
    } else {
      // Vulnerable post-filter pattern: take global top-2, then try to filter
      const globalTop2 = [...CORPUS].sort((a, b) => b.score - a.score).slice(0, 2);
      returned = globalTop2.filter(
        (d) => d.tenant === tenant && d.allowedRoles.includes(role)
      );
      if (returned.length === 0) {
        recallCollapsed = true;
      }
      leakedCount = globalTop2.filter(
        (d) => d.tenant !== tenant || !d.allowedRoles.includes(role)
      ).length;
    }

    setResults({ returned, leakedCount, recallCollapsed });

    await saveLabState(lessonId, {
      passed: filterMode === "pre" && leakedCount === 0,
      lastInput: { tenant, role, filterMode },
      lastOutput: { returnedIds: returned.map((r) => r.id), leakedCount },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          Caller Identity &amp; Filter Mode
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 mb-1">Caller Tenant</label>
            <select
              value={tenant}
              onChange={(e) => setTenant(e.target.value as Tenant)}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200"
            >
              <option value="acme">acme-corp</option>
              <option value="globex">globex-inc</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Caller Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200"
            >
              <option value="viewer">viewer</option>
              <option value="editor">editor</option>
              <option value="admin">admin</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setFilterMode("pre")}
            className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
              filterMode === "pre"
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                : "border-slate-800 bg-[#0f1624] text-slate-400"
            }`}
          >
            Pre-Retrieval Filter (Secure)
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("post")}
            className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
              filterMode === "post"
                ? "border-rose-500/50 bg-rose-500/10 text-rose-200"
                : "border-slate-800 bg-[#0f1624] text-slate-400"
            }`}
          >
            Post-Retrieval Top-2 (Flawed)
          </button>
        </div>

        <button
          type="button"
          onClick={handleSimulate}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          <Play className="h-3.5 w-3.5" />
          Simulate Query-Time RBAC Filter
        </button>
      </div>

      {results && (
        <div className="space-y-2.5">
          <div
            className={`rounded-lg border p-3 text-xs ${
              filterMode === "pre"
                ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
                : "border-amber-500/40 bg-amber-950/20 text-amber-200"
            }`}
          >
            {filterMode === "pre" ? (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>
                  Zero cross-tenant leakage. Returned {results.returned.length} authorized
                  chunk(s) for <strong>{tenant}</strong> ({role}).
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                <span>
                  Post-filter inspected {results.leakedCount} unauthorized top-K chunk(s) in
                  app memory{results.recallCollapsed ? " and collapsed recall to 0!" : "."}
                </span>
              </div>
            )}
          </div>

          {results.returned.map((doc) => (
            <div
              key={doc.id}
              className="rounded-lg border border-slate-800 bg-[#090d16] p-3 text-xs"
            >
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1">
                <span>
                  tenant={doc.tenant} · roles=[{doc.allowedRoles.join(",")}]
                </span>
                <span className="text-cyan-300">sim {doc.score}</span>
              </div>
              <div className="font-semibold text-white">{doc.title}</div>
              <p className="mt-0.5 text-slate-400">{doc.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
