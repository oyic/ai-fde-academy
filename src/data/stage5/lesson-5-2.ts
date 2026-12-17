import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson52: LessonContent = {
  meta: getLessonMeta("5.2")!,
  sections: [
    {
      id: "executive-readout",
      heading: "1. The Executive Value Readout: Proving ROI Against Baseline",
      summary:
        "Pilots stall in 'pilot purgatory' when FDEs demo cool features instead of presenting baseline-vs-current business impact and operational readiness.",
      paragraphs: [
        "At the end of a 3–4 week pilot, your executive sponsor (VP Ops, CFO, CTO) needs a crisp 1-page **Pilot Value Readout** to justify production rollout. Every readout must compare **Baseline (Stage 1.3)** against **Current Pilot Actuals** across four metrics: (1) Accuracy / STP Rate (`88% -> 95.4%`), (2) Average Handle Time (`6.5m -> 1.8m`), (3) Error / Escalation Rate, and (4) Unit Cost + Projected Annual Net Savings.",
        "Equally important for credibility: list **Open Risks** honestly (e.g., 'Scanned handwritten faxes still route to HITL') and present a tested **Rollback Plan** ('1-click feature flag disables AI routing and reverts to Zendesk manual queue in < 30s').",
      ],
      failureModes: [
        "Presenting subjective quotes ('agents like it') with no baseline AHT or accuracy comparison.",
        "Hiding known edge-case limitations until after production cutover.",
      ],
    },
    {
      id: "operator-handoff",
      heading: "2. Pilot-to-Production Handoff for Non-AI Customer Teams",
      summary:
        "A customer's internal IT team shouldn't need a PhD in ML to operate your system after you roll off.",
      paragraphs: [
        "When handing over to a customer team that lacks AI engineering experience, package operations into standard software engineering primitives they already understand: (1) **Runbooks & Dashboards** (3 clear alerts: SLA breach, DLQ backlog, API key expiry); (2) **Versioned Configs** (prompts, thresholds, and allowlists stored in Git/config UI, not buried in code); (3) **Scheduled Shadow-Eval CI** (automated weekly check against their Golden Dataset); and (4) **2-Week Hypercare + Shadow On-Call** where their engineers drive incident drills while you observe.",
      ],
      tradeoffs: [
        {
          option: "Abrupt Code Drop on Day 21",
          pros: "FDE moves to next account immediately.",
          cons: "Customer disables system on first minor incident; renewal risk.",
          whenToUse: "Never.",
        },
        {
          option: "Structured Handoff + Runbooks + Hypercare",
          pros: "Customer team owns day-to-day ops confidently; expands contract.",
          cons: "Requires 3–5 days of documentation and joint game-day drills.",
          whenToUse: "Every pilot-to-production graduation.",
        },
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-readout-summary",
      title: "Executive Readout ROI & Risk Summary Generator (TypeScript)",
      language: "typescript",
      caption:
        "Computes baseline vs pilot deltas, annualized net savings, and go/no-go readiness.",
      code: `export interface PilotReadoutInput {
  baselineAccuracyPct: number;
  pilotAccuracyPct: number;
  baselineAhtMin: number;
  pilotAhtMin: number;
  monthlyVolume: number;
  hourlyLaborUsd: number;
  monthlyAiCostUsd: number;
  hasRollbackPlan: boolean;
}

export function buildExecutiveReadout(input: PilotReadoutInput) {
  const accuracyDelta = Number((input.pilotAccuracyPct - input.baselineAccuracyPct).toFixed(1));
  const hoursSavedMonthly = Math.round(
    (input.monthlyVolume * (input.baselineAhtMin - input.pilotAhtMin)) / 60
  );
  const grossSavingsUsd = Math.round(hoursSavedMonthly * input.hourlyLaborUsd);
  const netAnnualSavingsUsd = (grossSavingsUsd - input.monthlyAiCostUsd) * 12;

  return {
    accuracyDelta,
    hoursSavedMonthly,
    netAnnualSavingsUsd,
    readyForProd: input.pilotAccuracyPct >= input.baselineAccuracyPct && input.hasRollbackPlan,
  };
}`,
    },
    {
      id: "py-handoff-checklist",
      title: "Production Handoff Readiness Gate (Python)",
      language: "python",
      caption:
        "Verifies operational artifacts (runbook, rollback flag, DLQ monitor, golden evals) before handoff sign-off.",
      code: `def check_handoff_readiness(artifacts: dict[str, bool]) -> dict:
    required = ["runbook_url", "rollback_feature_flag", "dlq_alert_configured", "golden_eval_ci"]
    missing = [k for k in required if not artifacts.get(k)]
    return {"handoff_ready": len(missing) == 0, "missing_items": missing}`,
    },
  ],
  diagram: {
    title: "Pilot-to-Production Executive Readout & Handoff Flow",
    subtitle: "Click any stage to inspect baseline deltas, rollback gates, and hypercare handoff.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "baseline-ref",
        label: "Stage 1 Baseline",
        sublabel: "AHT + Error Rate",
        x: 20,
        y: 70,
        width: 125,
        height: 76,
        kind: "input",
        whatHappens:
          "Pulls pre-pilot human AHT, accuracy, and monthly volume captured in the Stage 1.3 Workflow Dossier.",
        failureModes: [
          "No baseline captured at kickoff makes ROI claims unprovable.",
        ],
        latencyImpact: "N/A.",
        costImpact: "Establishes labor-savings denominator.",
      },
      {
        id: "pilot-telemetry",
        label: "Pilot Actuals",
        sublabel: "Eval + Trace Logs",
        x: 175,
        y: 70,
        width: 125,
        height: 76,
        kind: "process",
        whatHappens:
          "Aggregates 3-week pilot accuracy, p95 latency, DLQ escalation rate, and actual token spend.",
        failureModes: [
          "Cherry-picking best week instead of reporting full 3-week distribution.",
        ],
        latencyImpact: "Verifies p95 SLA compliance.",
        costImpact: "Captures real unit economics.",
      },
      {
        id: "exec-readout",
        label: "Value Readout",
        sublabel: "ROI + Open Risks",
        x: 330,
        y: 70,
        width: 132,
        height: 76,
        kind: "model",
        whatHappens:
          "Generates executive report: Baseline vs Pilot delta, net annual savings, open risks, and rollback plan.",
        failureModes: [
          "Omitting open risks surprises stakeholders post-launch.",
        ],
        latencyImpact: "N/A.",
        costImpact: "Unlocks production contract expansion.",
      },
      {
        id: "rollback-drill",
        label: "Rollback & Ops",
        sublabel: "<30s Kill Switch",
        x: 492,
        y: 70,
        width: 135,
        height: 76,
        kind: "gate",
        whatHappens:
          "Tests feature-flag rollback to manual queue, verifies DLQ alerts, and runs a 15-min game-day drill with client IT.",
        failureModes: [
          "Untested rollback plan fails during the first real outage.",
        ],
        latencyImpact: "< 30s recovery time objective (RTO).",
        costImpact: "Eliminates prolonged downtime.",
      },
      {
        id: "client-handoff",
        label: "Prod Handoff",
        sublabel: "Runbooks + Hypercare",
        x: 657,
        y: 70,
        width: 193,
        height: 76,
        kind: "output",
        whatHappens:
          "Transfers ownership via plain-English runbooks, config-driven thresholds, and 2-week hypercare.",
        failureModes: [
          "Leaving undocumented prompt/magic numbers only the FDE understands.",
        ],
        latencyImpact: "Sustained SLA post-handoff.",
        costImpact: "Frees FDE for next customer deployment.",
      },
    ],
    edges: [
      { from: "baseline-ref", to: "pilot-telemetry" },
      { from: "pilot-telemetry", to: "exec-readout" },
      { from: "exec-readout", to: "rollback-drill" },
      { from: "rollback-drill", to: "client-handoff" },
    ],
  },
  fdeScenario: {
    id: "fde-5-2",
    title: "Navigating a Customer Handover When Their Internal Team Lacks AI Experience",
    clientContext:
      "Your 4-week pilot succeeded (AHT dropped 62%, accuracy is 95.5%). Now you must hand operations over to the client's 3-person IT team, who have strong SQL/ops skills but zero experience with LLMs or vector DBs.",
    messyConstraint:
      "Their IT Lead is nervous about signing off on production ownership because they don't know how to debug 'AI weirdness' at 2:00 AM.",
    question:
      "How do you structure the handover so their IT team feels confident owning production?",
    options: [
      {
        id: "opt-a",
        label: "Send them a 40-page academic paper on Transformer attention and wish them luck.",
        rationale: "Irrelevant to day-to-day operations.",
        isRecommended: false,
        feedback:
          "IT ops teams need actionable playbooks ('If DLQ > 20, check NetSuite token'), not ML theory.",
      },
      {
        id: "opt-b",
        label:
          "Deliver symptom-based Incident Runbooks, a 1-click rollback feature flag, config-driven thresholds, a live game-day drill, and a 2-week hypercare window.",
        rationale: "Translates AI ops into standard IT ops primitives.",
        isRecommended: true,
        feedback:
          "Exact FDE handoff standard. When AI ops looks like standard feature flags, DLQ alerts, and runbooks—backed by a live game-day drill—traditional IT teams own it effortlessly.",
      },
      {
        id: "opt-c",
        label: "Keep your personal SSH key on their prod box and tell them to call you forever.",
        rationale: "Unscalable and violates security/handoff boundaries.",
        isRecommended: false,
        feedback:
          "Creates permanent FDE toil and fails enterprise access governance.",
      },
    ],
    fieldChecklist: [
      "Present Baseline vs Pilot metrics (Accuracy, AHT, Error Rate, Net Savings) in a 1-page Readout.",
      "Document Open Risks and exact mitigation/HITL boundaries.",
      "Test the < 30s rollback feature flag live with the customer's IT Lead.",
      "Provide symptom-based runbooks (SLA breach, DLQ spike, auth expiry) + 2-week hypercare.",
    ],
  },
  quiz: [
    {
      id: "q5-2-1",
      scenario:
        "You are presenting a Pilot Value Readout to a CFO after a 3-week invoice automation pilot.",
      prompt: "Which metric pair makes the strongest, most defensible business case?",
      options: [
        "Number of prompts written and vector embedding dimensions.",
        "Baseline vs. Pilot Accuracy, AHT reduction, Unit AI Cost, and Net Annualized Savings—alongside Open Risks and a tested Rollback Plan.",
        "Only the best 3 screenshots from Week 1.",
        "Total lines of TypeScript code.",
      ],
      correctIndex: 1,
      explanations: [
        "Internal implementation details don't prove ROI.",
        "Correct! Quantified baseline deltas + transparent risks + rollback readiness win executive sign-off.",
        "Anecdotes don't survive CFO review.",
        "LOC is not a business outcome.",
      ],
    },
    {
      id: "q5-2-2",
      scenario:
        "A customer's internal IT team has no AI engineers and is worried about owning your system post-pilot.",
      prompt: "What is the most effective way to de-risk their Day-1 operations?",
      options: [
        "Provide symptom-based runbooks, a 1-click rollback flag, automated Golden Dataset CI checks, and run a joint game-day drill.",
        "Ask them to hire 3 ML PhDs before launch.",
        "Remove all logging so they don't see warnings.",
        "Disable error alerts.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Standardizing runbooks, rollback levers, and drills makes AI ops manageable for any IT team.",
        "Unrealistic and unnecessary for operating a well-packaged pipeline.",
        "Hiding logs guarantees silent failures.",
        "Disabling alerts causes undetected outages.",
      ],
    },
    {
      id: "q5-2-3",
      scenario:
        "You are finalizing a Pilot Value Readout for production sign-off.",
      prompt:
        "Why must every Pilot Readout include an explicit Rollback Plan?",
      options: [
        "Because executives and IT leads need a guaranteed < 30s escape hatch back to the baseline manual workflow if an upstream outage occurs.",
        "Because Next.js requires a rollback file.",
        "To double the pilot duration.",
        "To bypass security reviews.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! A tested kill-switch lowers perceived launch risk and accelerates production approval.",
        "Not a framework requirement.",
        "Rollback plans speed up approval.",
        "Security teams *require* rollback/containment plans.",
      ],
    },
  ],
};
