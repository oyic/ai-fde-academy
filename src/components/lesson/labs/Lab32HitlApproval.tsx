"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

interface ApprovalItem {
  id: string;
  tool: "issue_refund" | "send_email" | "db_update";
  targetId: string;
  summary: string;
  amountCents?: number;
  idempotencyKey: string;
  status: "PENDING" | "EXECUTED" | "REJECTED";
  executionCount: number;
}

const INITIAL_QUEUE: ApprovalItem[] = [
  {
    id: "act-1",
    tool: "issue_refund",
    targetId: "ORD-4092",
    summary: "Refund duplicate charge of $120.00 to Acme Logistics",
    amountCents: 12000,
    idempotencyKey: "idem_9f8a2c1b4e70",
    status: "PENDING",
    executionCount: 0,
  },
  {
    id: "act-2",
    tool: "send_email",
    targetId: "CUST-118",
    summary: "Send SLA breach apology + credit memo to cfo@client.io",
    idempotencyKey: "idem_3b71d0e8a219",
    status: "PENDING",
    executionCount: 0,
  },
  {
    id: "act-3",
    tool: "db_update",
    targetId: "ACCT-772",
    summary: "Update customer billing_tier from 'trial' to 'enterprise'",
    idempotencyKey: "idem_c441e902f18a",
    status: "PENDING",
    executionCount: 0,
  },
];

export function Lab32HitlApproval({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [queue, setQueue] = useState<ApprovalItem[]>(INITIAL_QUEUE);
  const [auditLog, setAuditLog] = useState<string[]>([]);

  const handleAction = async (id: string, action: "approve" | "reject" | "replay") => {
    let logLine = "";
    const nextQueue = queue.map((item) => {
      if (item.id !== id) return item;

      if (action === "reject" && item.status === "PENDING") {
        logLine = `REJECTED ${item.tool} (${item.targetId}) — 0 side effects.`;
        return { ...item, status: "REJECTED" as const };
      }

      if (action === "approve") {
        if (item.status === "PENDING") {
          logLine = `EXECUTED ${item.tool} (${item.targetId}) with Idempotency-Key=${item.idempotencyKey}.`;
          return { ...item, status: "EXECUTED" as const, executionCount: 1 };
        }
        logLine = `IDEMPOTENT NO-OP on ${item.idempotencyKey}: already ${item.status} (executionCount stays ${item.executionCount}).`;
        return item;
      }

      if (action === "replay") {
        if (item.status === "EXECUTED") {
          logLine = `REPLAY BLOCKED by Idempotency-Key=${item.idempotencyKey}: returned cached result (still 1 execution).`;
        } else {
          logLine = `Cannot replay ${item.id}: status is ${item.status}.`;
        }
        return item;
      }

      return item;
    });

    setQueue(nextQueue);
    if (logLine) {
      setAuditLog((prev) => [logLine, ...prev].slice(0, 6));
    }

    const hasExecuted = nextQueue.some((i) => i.status === "EXECUTED");
    if (hasExecuted) {
      await saveLabState(lessonId, {
        passed: true,
        lastInput: { actionId: id, action },
        lastOutput: { logLine },
        updatedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090d16] px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          Tier-2 Write Approval Queue
        </div>
        <button
          type="button"
          onClick={() => {
            setQueue(INITIAL_QUEUE);
            setAuditLog([]);
          }}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="space-y-2.5">
        {queue.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5 text-xs space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold text-cyan-300">
                {item.tool} · {item.targetId}
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                  item.status === "EXECUTED"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : item.status === "REJECTED"
                      ? "bg-rose-500/15 text-rose-300"
                      : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {item.status} (runs: {item.executionCount})
              </span>
            </div>

            <p className="text-slate-200">{item.summary}</p>

            <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
              <KeyRound className="h-3 w-3 text-slate-500" />
              <span>Idempotency-Key: {item.idempotencyKey}</span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleAction(item.id, "approve")}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-3 w-3" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => handleAction(item.id, "reject")}
                disabled={item.status !== "PENDING"}
                className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-900/40 disabled:opacity-40"
              >
                <XCircle className="h-3 w-3" />
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleAction(item.id, "replay")}
                disabled={item.status !== "EXECUTED"}
                className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/50 disabled:opacity-40"
              >
                Simulate Double-Click Replay
              </button>
            </div>
          </div>
        ))}
      </div>

      {auditLog.length > 0 && (
        <div className="rounded-lg border border-slate-800 bg-[#0d1320] p-3 space-y-1.5">
          <div className="font-mono text-[10px] uppercase text-slate-400">
            Idempotency &amp; Audit Log
          </div>
          {auditLog.map((line, i) => (
            <div key={i} className="font-mono text-[11px] text-cyan-200">
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
