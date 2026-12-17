import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson41: LessonContent = {
  meta: getLessonMeta("4.1")!,
  sections: [
    {
      id: "golden-datasets",
      heading: "1. Golden Datasets: Stratified Beyond Happy Paths",
      summary:
        "Vibe-checking 5 prompts in a playground hides 20% regressions—production teams gate every prompt or model change on a stratified Golden Dataset.",
      paragraphs: [
        "A real Golden Dataset is not 50 easy examples. Stratify at least 40–100 production-derived cases across four buckets: (1) **Happy Path (50%)**: common clean inputs; (2) **Edge Cases (25%)**: missing fields, multi-currency, long payloads; (3) **Refusal / Out-of-Scope (15%)**: questions the bot must decline or abstain on; and (4) **Adversarial (10%)**: prompt injections, malformed encodings, and conflicting instructions.",
        "Every eval case stores `{ id, category, input, expectedOutputOrAssertions, severity }`. Track **regression rate** (cases that passed in v1 and failed in v2) separately from aggregate accuracy—an overall +2% average score that hides a 10% regression on P0 financial edge cases is a failed release.",
      ],
      tradeoffs: [
        {
          option: "Deterministic Code Graders (Exact / Schema / Regex)",
          pros: "Fast (< 1ms), $0 cost, 100% reproducible in CI.",
          cons: "Cannot judge open-ended prose tone or semantic equivalence.",
          whenToUse: "Classification, extraction, tool calls, SQL, and refusal checks.",
        },
        {
          option: "LLM-as-a-Judge (Rubric + Pairwise)",
          pros: "Evaluates faithfulness, tone, and completeness on free-form answers.",
          cons: "Non-zero cost/latency; exhibits position/verbosity bias unless calibrated.",
          whenToUse: "RAG faithfulness and draft quality, calibrated against 30 human-labeled anchors.",
        },
      ],
    },
    {
      id: "prompt-diffing",
      heading: "2. Prompt v1 vs. v2 Regression Diffing in CI",
      summary:
        "Never ship a prompt edit or model upgrade without a side-by-side pass/fail diff matrix.",
      paragraphs: [
        "Whenever you upgrade a model (e.g., `gpt-4o-mini` -> `gpt-4.1-mini`) or edit a system prompt, run both versions against the exact same frozen Golden Dataset. Inspect the 2x2 transition matrix: `PASS -> PASS`, `FAIL -> PASS` (improvements), `PASS -> FAIL` (**regressions**), and `FAIL -> FAIL`. Block deployment if `regressions > 0` on P0 cases.",
      ],
      failureModes: [
        "Testing only happy-path synthetic prompts authored by the developer.",
        "Changing the eval dataset and the prompt in the same PR, making before/after scores incomparable.",
        "Using an uncalibrated LLM judge without human-agreement baseline.",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-eval-diff",
      title: "Prompt v1 vs. v2 Regression Diff Runner (TypeScript)",
      language: "typescript",
      caption:
        "Computes exact pass/fail transitions and blocks release if any P0 regression occurs.",
      code: `export interface EvalCase {
  id: string;
  severity: "P0" | "P1";
  expectedLabel: string;
}

export function diffEvalRuns(
  cases: EvalCase[],
  v1Outputs: Record<string, string>,
  v2Outputs: Record<string, string>
) {
  let improved = 0;
  let regressed = 0;
  const p0Regressions: string[] = [];

  for (const c of cases) {
    const pass1 = v1Outputs[c.id] === c.expectedLabel;
    const pass2 = v2Outputs[c.id] === c.expectedLabel;
    if (!pass1 && pass2) improved++;
    if (pass1 && !pass2) {
      regressed++;
      if (c.severity === "P0") p0Regressions.push(c.id);
    }
  }

  return {
    total: cases.length,
    improved,
    regressed,
    p0Regressions,
    releaseApproved: p0Regressions.length === 0,
  };
}`,
    },
    {
      id: "py-calibrated-judge",
      title: "Calibrated Faithfulness Grader (Python)",
      language: "python",
      caption:
        "Deterministic pre-checks followed by a structured rubric grader.",
      code: `def grade_extraction_case(pred: dict, expected: dict) -> dict:
    checks = {
        "intent_match": pred.get("intent") == expected.get("intent"),
        "currency_match": pred.get("currency") == expected.get("currency"),
        "total_exact": pred.get("total_cents") == expected.get("total_cents"),
    }
    passed = all(checks.values())
    return {"passed": passed, "checks": checks}`,
    },
  ],
  diagram: {
    title: "Golden Dataset & CI Regression Diff Pipeline",
    subtitle: "Click any node to inspect dataset stratification, deterministic/LLM graders, and release gating.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "golden-ds",
        label: "Golden Dataset",
        sublabel: "Stratified 4 Buckets",
        x: 20,
        y: 70,
        width: 128,
        height: 76,
        kind: "input",
        whatHappens:
          "Versioned JSONL dataset covering Happy Path, Edge Cases, Refusals, and Adversarial inputs.",
        failureModes: [
          "Unversioned datasets allow silent drift in eval baselines.",
        ],
        latencyImpact: "Offline CI step (10–60s for 100 cases).",
        costImpact: "Pennies per CI run on mini/cached models.",
      },
      {
        id: "v1-runner",
        label: "Baseline (v1)",
        sublabel: "Frozen Prod Prompt",
        x: 180,
        y: 25,
        width: 135,
        height: 68,
        kind: "process",
        whatHappens:
          "Runs or loads cached outputs from current production prompt/model on the exact same cases.",
        failureModes: [
          "Comparing v2 against last month's stale v1 numbers on a different dataset.",
        ],
        latencyImpact: "Parallelized (concurrency=10).",
        costImpact: "Baseline benchmark cost.",
      },
      {
        id: "v2-runner",
        label: "Candidate (v2)",
        sublabel: "New Prompt / Model",
        x: 180,
        y: 132,
        width: 135,
        height: 68,
        kind: "model",
        whatHappens:
          "Executes proposed prompt edit or upgraded model at temperature=0 across all cases.",
        failureModes: [
          "High temperature makes CI eval runs flaky.",
        ],
        latencyImpact: "Parallelized (concurrency=10).",
        costImpact: "Bounded by dataset size.",
      },
      {
        id: "graders",
        label: "Grader Suite",
        sublabel: "Code + Rubric Judge",
        x: 355,
        y: 70,
        width: 135,
        height: 76,
        kind: "process",
        whatHappens:
          "Runs deterministic assertions (Zod, exact match, refusal) first, then calibrated LLM-as-a-Judge for prose.",
        failureModes: [
          "Using an LLM judge for things a 3-line unit test can check deterministically.",
        ],
        latencyImpact: "< 1ms for code graders; ~500ms/case for LLM judge.",
        costImpact: "Code graders are free.",
      },
      {
        id: "diff-gate",
        label: "Regression Gate",
        sublabel: "PASS->FAIL Check",
        x: 525,
        y: 70,
        width: 135,
        height: 76,
        kind: "gate",
        whatHappens:
          "Computes 2x2 transition diff; blocks merge if any P0 case regressed (`PASS -> FAIL`).",
        failureModes: [
          "Looking only at aggregate % hides P0 regressions.",
        ],
        latencyImpact: "< 1ms.",
        costImpact: "Prevents broken deployments.",
      },
      {
        id: "release-report",
        label: "Eval Readout",
        sublabel: "Ship / Block Artifact",
        x: 695,
        y: 70,
        width: 155,
        height: 76,
        kind: "output",
        whatHappens:
          "Generates auditable pass/fail diff report for engineering and customer stakeholders.",
        failureModes: [
          "Shipping model upgrades without stakeholder-visible proof.",
        ],
        latencyImpact: "Instant.",
        costImpact: "Builds executive confidence.",
      },
    ],
    edges: [
      { from: "golden-ds", to: "v1-runner" },
      { from: "golden-ds", to: "v2-runner" },
      { from: "v1-runner", to: "graders" },
      { from: "v2-runner", to: "graders" },
      { from: "graders", to: "diff-gate" },
      { from: "diff-gate", to: "release-report" },
    ],
  },
  fdeScenario: {
    id: "fde-4-1",
    title: "Proving to a Skeptical VP That a Model Upgrade Didn't Regress Accuracy",
    clientContext:
      "You want to migrate a customer's invoice triage pipeline from an older expensive model to a newer, faster model that cuts latency by 45% and cost by 60%.",
    messyConstraint:
      "The VP of Finance refuses to sign off because 'last time an AI vendor upgraded a model, our tax-code extraction broke for two weeks.' They don't trust subjective demos.",
    question:
      "How do you win objective sign-off from the skeptical VP?",
    options: [
      {
        id: "opt-a",
        label: "Show 5 cherry-picked invoices in a live Zoom demo where the new model looks fast.",
        rationale: "Anecdotal; fails executive scrutiny.",
        isRecommended: false,
        feedback:
          "Skeptical finance leaders know 5 cherry-picked demos prove nothing about edge-case regressions.",
      },
      {
        id: "opt-b",
        label:
          "Run both models side-by-side on a 100-case Golden Dataset sampled from their historical invoices, present the exact 2x2 regression diff (0 P0 regressions), and run 48h shadow comparison.",
        rationale: "Empirical, auditable proof.",
        isRecommended: true,
        feedback:
          "Gold-standard FDE move. Showing exact pass/fail diffs on their own historical edge cases—plus 48h shadow agreement—turns skepticism into immediate sign-off.",
      },
      {
        id: "opt-c",
        label: "Silently swap the model in production without telling the VP.",
        rationale: "Destroys trust if any edge case shifts.",
        isRecommended: false,
        feedback:
          "Never silently change production model behavior on a customer's critical workflow.",
      },
    ],
    fieldChecklist: [
      "Sample 50–100 real historical cases stratified across Happy, Edge, Refusal, and Adversarial.",
      "Freeze the Golden Dataset version before running v1 vs v2.",
      "Use deterministic code graders for schemas, numbers, and enums.",
      "Require 0 P0 regressions (`PASS -> FAIL`) before promoting v2.",
    ],
  },
  quiz: [
    {
      id: "q4-1-1",
      scenario:
        "Prompt v2 improves overall eval accuracy from 88% to 91%, but introduces 3 `PASS -> FAIL` regressions on P0 refund-cap checks.",
      prompt: "Should Prompt v2 be deployed to production?",
      options: [
        "Yes, because 91% > 88%.",
        "No—P0 regressions block release regardless of aggregate score gains until resolved.",
        "Yes, if you raise temperature to 0.7.",
        "Delete the 3 failing cases from the dataset.",
      ],
      correctIndex: 1,
      explanations: [
        "Aggregate averages mask critical regressions.",
        "Correct! Always gate releases on zero P0 regressions (`PASS -> FAIL`).",
        "Higher temperature adds variance, not safety.",
        "Deleting failing eval cases falsifies your quality bar.",
      ],
    },
    {
      id: "q4-1-2",
      scenario:
        "You need to grade whether an LLM extracted `{ currency: 'USD', total_cents: 15000 }` accurately.",
      prompt: "Which grader type should you use?",
      options: [
        "An expensive reasoning LLM-as-a-Judge.",
        "A deterministic code grader (exact field/schema equality).",
        "Manual human grading on every CI commit.",
        "Cosine similarity between JSON strings.",
      ],
      correctIndex: 1,
      explanations: [
        "Overkill, slower, and non-deterministic for exact values.",
        "Correct! Deterministic code graders are instant, free, and 100% reproducible.",
        "Manual grading doesn't scale in CI.",
        "Cosine similarity ignores numeric accuracy.",
      ],
    },
    {
      id: "q4-1-3",
      scenario:
        "A Golden Dataset only contains 20 clean, well-formatted support tickets.",
      prompt: "What is the biggest blind spot of this eval suite?",
      options: [
        "It cannot catch failures on malformed inputs, out-of-scope refusals, or prompt injections.",
        "20 cases is too slow for Node.js.",
        "It forces the model to use BM25.",
        "It disables JSON Mode.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Stratify across Happy Path, Edge Cases, Refusals, and Adversarial inputs.",
        "20 cases run in seconds.",
        "Eval suites don't alter retrieval algorithms.",
        "Eval suites don't disable JSON Mode.",
      ],
    },
  ],
};
