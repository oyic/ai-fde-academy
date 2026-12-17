# AI Engineering & Forward Deployed Engineering (FDE) Interactive Academy

A local, interactive web-based learning workbench built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**, featuring local JSON persistence (`./data/progress.json`) and built-in deterministic mock LLM/API adapters.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

All progress, quiz scores, lab outputs, FDE field notes, and saved artifacts (such as Workflow Dossiers) are automatically persisted to `./data/progress.json`.

## Optional: Plugging In Real LLM API Keys

By default, every interactive lab runs 100% locally with zero external dependencies or paid APIs. If you want to test **Live API Mode** in compatible labs:

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Add your key(s):
   ```env
   OPENAI_API_KEY=sk-...
   ANTHROPIC_API_KEY=sk-ant-...
   ```
3. Restart `npm run dev`. When a key is detected on the server, the simulator endpoint (`/api/llm/simulate`) can route requests to the configured provider when **Live API Mode** is enabled in the lab.

## Architecture

- `src/app/` — Next.js App Router pages (`/`, `/lesson/[id]`) and API routes (`/api/progress`, `/api/llm/simulate`).
- `src/lib/progress-store.ts` — Atomic local filesystem persistence for `./data/progress.json`.
- `src/data/curriculum.ts` & `src/data/stage1/` — Curriculum metadata (5 Stages, 15 Lessons) and full technical content for Stage 1.
- `src/components/` — Split-pane lesson workbench, interactive SVG architecture diagrams, runnable labs, FDE scenarios, and 3-question mastery quizzes.
