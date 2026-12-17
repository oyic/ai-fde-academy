export interface StageMeta {
  id: number;
  title: string;
  subtitle: string;
}

export interface LessonMeta {
  id: string;
  stageId: number;
  number: string;
  title: string;
  estimatedMinutes: number;
  labSummary: string;
  fdeSummary: string;
  isImplemented: boolean;
}

export interface TechnicalSection {
  id: string;
  heading: string;
  summary: string;
  paragraphs: string[];
  tradeoffs?: Array<{
    option: string;
    pros: string;
    cons: string;
    whenToUse: string;
  }>;
  failureModes?: string[];
}

export interface CodeSnippet {
  id: string;
  title: string;
  language: "typescript" | "python";
  caption: string;
  code: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "input" | "process" | "model" | "gate" | "output" | "fallback";
  whatHappens: string;
  failureModes: string[];
  latencyImpact: string;
  costImpact: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface InteractiveDiagramSpec {
  title: string;
  subtitle: string;
  viewBox: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface FdeScenarioOption {
  id: string;
  label: string;
  rationale: string;
  isRecommended: boolean;
  feedback: string;
}

export interface FdeScenario {
  id: string;
  title: string;
  clientContext: string;
  messyConstraint: string;
  question: string;
  options: FdeScenarioOption[];
  fieldChecklist: string[];
}

export interface QuizQuestion {
  id: string;
  scenario: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanations: string[];
}

export interface LessonContent {
  meta: LessonMeta;
  sections: TechnicalSection[];
  codeSnippets: CodeSnippet[];
  diagram: InteractiveDiagramSpec;
  fdeScenario: FdeScenario;
  quiz: QuizQuestion[];
}
