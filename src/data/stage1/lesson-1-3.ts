import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson13: LessonContent = {
  meta: getLessonMeta("1.3")!,
  sections: [
    {
      id: "shadow-first",
      heading: "1. Shadow the Operator Before Writing Code",
      summary:
        "Stakeholder slide decks describe the idealized process; only shadowing the actual operator reveals the real edge cases.",
      paragraphs: [
        "In Forward Deployed Engineering, the first 48 hours on a customer engagement should be spent watching 2–3 operators execute the workflow live. You will almost always discover 'shadow systems': an undocumented Excel lookup table, a Slack channel where exceptions get escalated, or a copy-paste step between two legacy ERPs.",
        "Every workflow audit must document six concrete primitives in a 1-page Workflow Dossier: (1) Trigger (what starts the job), (2) Actor (who owns the outcome), (3) Data Sources & Sinks (exact APIs/tables/permissions), (4) Decision Logic & Exceptions, (5) Cost of Failure (blast radius of false positive vs false negative), and (6) SLA & p95 Latency Budget.",
      ],
      failureModes: [
        "Building against an executive's description of the process and discovering in Week 3 that 40% of inputs arrive as scanned faxes.",
        "Ignoring exception paths—where 80% of engineering complexity actually lives.",
      ],
    },
    {
      id: "baseline-metrics",
      heading: "2. Baseline Metrics & Asymmetric Error Costs",
      summary:
        "You cannot prove pilot ROI without measuring the 'As-Is' baseline before your first LLM call.",
      paragraphs: [
        "Before deploying a model, capture four baseline numbers over a representative sample (at least 100 historical cases): Daily Volume, Average Handle Time (AHT), Current Human Error Rate, and Cost per Error. Not all errors are equal: in support triage, misrouting a ticket costs 2 minutes (low blast radius); in finance, issuing an erroneous $5,000 refund is a severe P1 incident.",
        "Use asymmetric error costs to set your automation boundary. High-volume, low-blast-radius steps (drafting replies, tagging, extracting fields for review) are ideal for Day-1 automation. High-blast-radius writes require Human-in-the-Loop (HITL) approval until shadow-mode accuracy exceeds the human baseline.",
      ],
      tradeoffs: [
        {
          option: "Shadow Mode (Drafts only, human clicks Send)",
          pros: "Zero blast radius; builds real-world golden dataset and trust.",
          cons: "Saves 50–70% of AHT rather than 100% initially.",
          whenToUse: "First 2–4 weeks of any high-stakes customer pilot.",
        },
        {
          option: "Full Autonomous Execution",
          pros: "Maximum throughput and AHT reduction.",
          cons: "Single hallucinated write can kill executive sponsorship.",
          whenToUse: "Only after proven evals + deterministic guardrails + idempotency.",
        },
      ],
    },
    {
      id: "scoping-vs-agents",
      heading: "3. Scoping Bounded Workflows Over 'Automate Everything' Agents",
      summary:
        "When a stakeholder asks for an autonomous agent across 6 departments, slice it down to 1 measurable bottleneck.",
      paragraphs: [
        "Executives often ask for 'an AI agent that handles everything.' Unbounded multi-department agents fail in 3-week pilots because permissions, data quality, and evaluation criteria explode combinatorially. An FDE translates vague ambition into a crisp pilot contract: 1 trigger, 1 primary data source, 1 target sink, explicit non-goals, and a quantitative exit criterion (e.g., '>= 92% field accuracy on 200 golden tickets, p95 < 2.5s, AHT reduced by >= 40%').",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-sla-budget",
      title: "Latency & Cost SLA Budget Calculator (TypeScript)",
      language: "typescript",
      caption:
        "Validates that a proposed workflow architecture fits inside the customer's p95 latency and unit-cost budget.",
      code: `export interface WorkflowBudget {
  monthlyVolume: number;
  humanAhtMinutes: number;
  hourlyLaborUsd: number;
  p95LatencyBudgetMs: number;
  retrievalMs: number;
  llmTtftMs: number;
  llmDecodeMs: number;
  downstreamWriteMs: number;
  costPerRunUsd: number;
}

export function evaluatePilotViability(b: WorkflowBudget) {
  const totalP95Ms = b.retrievalMs + b.llmTtftMs + b.llmDecodeMs + b.downstreamWriteMs;
  const fitsSla = totalP95Ms <= b.p95LatencyBudgetMs;

  const currentMonthlyLaborUsd = (b.monthlyVolume * b.humanAhtMinutes / 60) * b.hourlyLaborUsd;
  const projectedAiCostUsd = b.monthlyVolume * b.costPerRunUsd;
  // Assume conservative 60% AHT reduction in shadow/HITL mode
  const netMonthlySavingsUsd = currentMonthlyLaborUsd * 0.6 - projectedAiCostUsd;

  return {
    totalP95Ms,
    fitsSla,
    currentMonthlyLaborUsd: Math.round(currentMonthlyLaborUsd),
    projectedAiCostUsd: Math.round(projectedAiCostUsd),
    netMonthlySavingsUsd: Math.round(netMonthlySavingsUsd),
  };
}`,
    },
    {
      id: "py-baseline-audit",
      title: "Baseline Accuracy & Error Cost Audit (Python)",
      language: "python",
      caption:
        "Computes baseline human error rate and expected monthly risk before proposing automation thresholds.",
      code: `from dataclasses import dataclass

@dataclass
class AuditSample:
    total_cases: int
    human_errors: int
    false_positive_cost_usd: float
    false_negative_cost_usd: float

def summarize_baseline(sample: AuditSample) -> dict[str, float]:
    baseline_accuracy = (sample.total_cases - sample.human_errors) / sample.total_cases
    asymmetry_ratio = sample.false_positive_cost_usd / max(1.0, sample.false_negative_cost_usd)
    return {
        "baseline_accuracy": round(baseline_accuracy, 4),
        "human_error_rate": round(1.0 - baseline_accuracy, 4),
        "fp_to_fn_cost_ratio": round(asymmetry_ratio, 2),
    }`,
    },
  ],
  diagram: {
    title: "FDE Customer Workflow Audit & Scoping Map",
    subtitle: "Click each node to see discovery questions, hidden failure modes, and SLA impact.",
    viewBox: "0 0 880 220",
    nodes: [
      {
        id: "trigger",
        label: "Trigger",
        sublabel: "Webhook / Email / Cron",
        x: 20,
        y: 65,
        width: 118,
        height: 76,
        kind: "input",
        whatHappens:
          "Identifies the exact event that initiates work (e.g., Zendesk ticket created, SFTP invoice drop).",
        failureModes: [
          "Batch cron jobs hide real-time SLA expectations until demo day.",
          "Duplicate webhook deliveries trigger double-processing.",
        ],
        latencyImpact: "Defines whether workflow is sync (<3s) or async (minutes).",
        costImpact: "Volume spikes (e.g., end-of-month close) drive peak token concurrency.",
      },
      {
        id: "actor",
        label: "Human Actor",
        sublabel: "Operator & Roles",
        x: 164,
        y: 65,
        width: 122,
        height: 76,
        kind: "process",
        whatHappens:
          "Maps who currently performs the task, their tools, and what decisions they make on exceptions.",
        failureModes: [
          "Designing UI for managers instead of the frontline operator who uses keyboard shortcuts.",
        ],
        latencyImpact: "Operator wait tolerance is ~1.5s for interactive drafts.",
        costImpact: "Baseline AHT * hourly rate establishes the ROI ceiling.",
      },
      {
        id: "sources",
        label: "Data Sources",
        sublabel: "CRM / ERP / Sheets",
        x: 312,
        y: 65,
        width: 126,
        height: 76,
        kind: "process",
        whatHappens:
          "Inventories every read dependency, auth mechanism, rate limit, and shadow spreadsheet.",
        failureModes: [
          "Critical lookup data lives in a local Excel file on one analyst's laptop.",
          "Legacy ERP API lacks sandbox or enforces 10 req/min rate limits.",
        ],
        latencyImpact: "Slow legacy SOAP/REST joins often dominate 70% of p95 latency.",
        costImpact: "Stale data causes wasted LLM calls and wrong outputs.",
      },
      {
        id: "bottleneck",
        label: "Decision Step",
        sublabel: "AI-Shaped Slice",
        x: 464,
        y: 65,
        width: 126,
        height: 76,
        kind: "model",
        whatHappens:
          "Isolates the specific unstructured-to-structured reasoning step where LLMs add leverage.",
        failureModes: [
          "Using an LLM for deterministic arithmetic or lookup rules better handled in SQL/code.",
        ],
        latencyImpact: "Model tier selection (mini vs reasoning) sets TTFT.",
        costImpact: "Narrowing prompt scope cuts token spend by 50%+.",
      },
      {
        id: "action-sink",
        label: "Target Sink",
        sublabel: "Write + Audit Log",
        x: 616,
        y: 65,
        width: 122,
        height: 76,
        kind: "output",
        whatHappens:
          "Defines the exact write target (draft reply, CRM tag, ERP staging table) and rollback path.",
        failureModes: [
          "Direct production writes without staging or HITL during pilot.",
        ],
        latencyImpact: "Async write queues decouple user UX from slow ERP commits.",
        costImpact: "Blast radius of an error determines required guardrail investment.",
      },
      {
        id: "sla-gate",
        label: "SLA & Baseline",
        sublabel: "Exit Criteria",
        x: 764,
        y: 65,
        width: 98,
        height: 76,
        kind: "gate",
        whatHappens:
          "Locks quantitative pilot targets: accuracy vs baseline, p95 latency, and unit cost.",
        failureModes: [
          "Vague success criteria ('looks good') stall pilot-to-production sign-off.",
        ],
        latencyImpact: "Enforces p95 budget alarms in production.",
        costImpact: "Proves net ROI to the executive sponsor.",
      },
    ],
    edges: [
      { from: "trigger", to: "actor" },
      { from: "actor", to: "sources" },
      { from: "sources", to: "bottleneck" },
      { from: "bottleneck", to: "action-sink" },
      { from: "action-sink", to: "sla-gate" },
    ],
  },
  fdeScenario: {
    id: "fde-1-3",
    title: "Stakeholder Asks to 'Automate Everything With an Agent'",
    clientContext:
      "During a kickoff call, the VP of Operations asks your team to build 'one autonomous AI agent that handles customer onboarding, billing disputes, contract redlines, and CRM updates' in a 3-week pilot.",
    messyConstraint:
      "None of the 4 workflows have documented SLAs, the CRM has 140 custom fields with inconsistent meanings, and Finance refuses to grant write access to billing without an audit trail.",
    question:
      "How do you scope the 3-week pilot so it actually ships and earns production buy-in?",
    options: [
      {
        id: "opt-a",
        label: "Agree to build a multi-agent orchestrator covering all 4 workflows to keep the VP excited.",
        rationale: "Sets up a guaranteed Week-3 failure.",
        isRecommended: false,
        feedback:
          "Classic FDE trap. Four unmapped workflows with blocked Finance credentials cannot be evaluated or stabilized in 3 weeks.",
      },
      {
        id: "opt-b",
        label:
          "Audit all 4 briefly, then propose a bounded 3-week pilot on 1 high-volume, low-blast-radius workflow (e.g., onboarding ticket triage in shadow mode) with explicit baseline metrics and Week-3 exit criteria.",
        rationale: "Delivers measurable value fast while de-risking writes.",
        isRecommended: true,
        feedback:
          "Text-book FDE scoping. You validate the architecture end-to-end on one clean slice, prove AHT/accuracy gains against a measured baseline, and use that credibility to unlock Phase 2.",
      },
      {
        id: "opt-c",
        label: "Tell the VP that AI cannot help until their CRM is completely cleaned up over the next 6 months.",
        rationale: "Too passive; loses momentum.",
        isRecommended: false,
        feedback:
          "Customers hire FDEs to ship value inside messy reality, not wait 6 months for a data warehouse rewrite. Pick the cleanest slice and start measuring.",
      },
    ],
    fieldChecklist: [
      "Shadow 2 frontline operators for 60 minutes to capture real AHT and shadow spreadsheets.",
      "Rank candidate workflows by (Volume × Pain) / Blast Radius.",
      "Document explicit Pilot Non-Goals in the 1-page Workflow Dossier.",
      "Get written sign-off on 3 numeric exit criteria before writing application code.",
    ],
  },
  quiz: [
    {
      id: "q1-3-1",
      scenario:
        "A support team handles 1,000 tickets/day. Misclassifying a ticket's category costs 90 seconds of re-routing; auto-issuing a wrong refund costs $400 + chargeback fees.",
      prompt: "How should this asymmetric error cost shape your Day-1 pilot scope?",
      options: [
        "Automate refunds first because they have the highest dollar value.",
        "Automate ticket classification and draft replies first; keep refunds behind a Human-in-the-Loop approval gate.",
        "Use temperature=0.8 for refunds so the model explores more options.",
        "Skip baseline measurement since both tasks use the same LLM.",
      ],
      correctIndex: 1,
      explanations: [
        "High blast-radius writes should never be the first unguarded autonomous step.",
        "Correct! Start where error cost is low and volume is high, while gating high-cost writes behind HITL.",
        "High temperature increases variance and error rate on financial decisions.",
        "Baseline metrics are essential for both, especially where error costs differ by orders of magnitude.",
      ],
    },
    {
      id: "q1-3-2",
      scenario:
        "During discovery, an executive tells you their team's invoice approval takes 2 steps in NetSuite. When you shadow an analyst, you see them exporting a CSV to Excel and checking a shared Google Sheet of vendor exceptions.",
      prompt: "What is the biggest risk if you had skipped shadowing and built straight from the executive's spec?",
      options: [
        "NetSuite's API would be slightly slower.",
        "Your pipeline would miss the undocumented exception rules in the Google Sheet, causing silent accuracy failures in production.",
        "The LLM would refuse to read CSV files.",
        "TypeScript would fail to compile.",
      ],
      correctIndex: 1,
      explanations: [
        "API speed is secondary to missing business logic.",
        "Correct! Shadow systems hold the tacit rules operators use daily; missing them guarantees low real-world accuracy.",
        "LLMs can read CSV text; the issue is that the system wouldn't even know the Google Sheet existed.",
        "This is a requirements/discovery failure, not a compiler issue.",
      ],
    },
    {
      id: "q1-3-3",
      scenario:
        "You are writing a 1-page Workflow Dossier for a 3-week customer pilot.",
      prompt: "Which set of fields is essential to make the pilot measurable and bounded?",
      options: [
        "Model brand name, logo color, and team Slack handle.",
        "Trigger, Actor, Data Sources, Cost of Failure, Baseline AHT/Accuracy, and p95 Latency Budget.",
        "Only the customer's annual revenue.",
        "A 20-page architecture diagram for all future 2027 features.",
      ],
      correctIndex: 1,
      explanations: [
        "None of these define operational boundaries or measurable ROI.",
        "Correct! These six primitives define who, what, where, how fast, and how you will prove success.",
        "Annual revenue doesn't bound a technical workflow or SLA.",
        "Over-planning distant features violates bounded 3-week pilot discipline.",
      ],
    },
  ],
};
