# BRIEFING — 2026-08-18T21:51:00Z

## Mission
Comprehensive audit of Calculation Engines (IAT, IRE, PEA, LCSP economic simulation, technical memory generation) and Testing Infrastructure (Vitest setup, test coverage, mocks) for Requirements R3 & R4.

## 🔒 My Identity
- Archetype: explorer
- Roles: Calculation Engine, Math Verification & Testing Specialist
- Working directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_3
- Original parent: 6e440453-8ed5-4b77-a5ed-416b18707d1d
- Milestone: Survey & Deep Analysis (R3 & R4)

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Verify mathematical formulas, bounds [0-100%], division by zero, LCSP compliance
- Audit testing infrastructure and missing test coverage

## Current Parent
- Conversation ID: 6e440453-8ed5-4b77-a5ed-416b18707d1d
- Updated: 2026-08-18T21:51:00Z

## Investigation State
- **Explored paths**:
  - `package.json`, `vitest.config.ts`, `src/test/*`
  - `src/components/tender/EconomicSimulator.tsx`
  - `src/components/tender/AnalysisReport.tsx`
  - `supabase/functions/analyze-tender/index.ts`
  - `supabase/functions/generate-memory/index.ts`
  - `src/hooks/useTechnicalMemory.ts`, `src/pages/TechnicalMemory.tsx`
  - `src/hooks/useNewAnalysis.ts`, `src/pages/NewAnalysis.tsx`, `src/pages/ReportView.tsx`
  - `src/hooks/useCompanyProfile.ts`, `src/lib/report-export.ts`, `src/contexts/CurrencyContext.tsx`
- **Key findings**:
  - Critical math & design flaws in Economic Simulator (hardcoded 30% discount cap, hardcoded 25% temerity threshold, confusion of gross margin with price-to-budget ratio, division by zero when budget is 0).
  - Missing deterministic clamp/normalization on IAT/IRE/PEA scores and mathematical incoherence between IRE exclusion risk and PEA award probability.
  - Omission of `criteriosEconomicos` prop in `ReportView.tsx`.
  - Object-to-string bug in `report-export.ts` rendering `[object Object]` for structured solvencia items.
  - Token budget bottleneck in `generate-memory` (`max_tokens: 2200` vs 1800 words request).
  - Test coverage gap: zero tests for math engine, simulator, auth flows, memory hooks, or company profile calculations.
- **Unexplored areas**: None remaining in R3/R4 scope.

## Key Decisions Made
- Cataloged all mathematical flaws, legal LCSP deviations, edge function pipelines, and test gaps.
- Designed 4-tier testing architecture and feature inventory for `PROJECT.md`.

## Artifact Index
- `handoff.md` — Comprehensive analysis and handoff report.
- `progress.md` — Progress tracker.
- `DISPATCH.md` — Task dispatch log.
