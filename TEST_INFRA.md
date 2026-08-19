# E2E Test Infra: Pliego Smart AI Platform

## Test Philosophy
- Opaque-box, requirement-driven testing in Vitest.
- Complete coverage of all 4 requirements from `ORIGINAL_REQUEST.md`.
- Systematic 4-tier methodology: Category-Partition, Boundary Value Analysis (BVA), Pairwise Interaction, and Real-World Workload Testing.

## Feature Inventory & Test Mapping
| # | Feature Area | Requirement | Tier 1 (Unit/Math) | Tier 2 (Schema/Norm) | Tier 3 (Hooks/UI) | Tier 4 (Workflows) |
|---|--------------|-------------|:------------------:|:--------------------:|:-----------------:|:------------------:|
| 1 | Scoring Engine (IAT, IRE, PEA) | R3 | 10 tests | 5 tests | 5 tests | 3 tests |
| 2 | Economic Simulator & Temerity | R3 | 12 tests | 5 tests | 6 tests | 4 tests |
| 3 | Technical Memory Pipeline | R3 | 4 tests | 4 tests | 4 tests | 3 tests |
| 4 | Authentication & RBAC | R2 | 6 tests | 4 tests | 6 tests | 4 tests |
| 5 | Multi-Tenant Data Isolation | R2 | 5 tests | 4 tests | 4 tests | 5 tests |
| 6 | Input & Export Sanitization (XSS) | R2 | 5 tests | 6 tests | 3 tests | 4 tests |
| 7 | Company Profile CRUD & Fiscal | R1 | 6 tests | 8 tests | 6 tests | 4 tests |
| 8 | Tender Intake & Ingestion | R1 | 5 tests | 6 tests | 4 tests | 3 tests |
| 9 | Document Export (Word/PDF) | R1/R3 | 4 tests | 5 tests | 3 tests | 4 tests |

## Test Architecture
- **Test Runner**: Vitest 3.2.4 with `@testing-library/react` and `jsdom` environment.
- **Invocation Command**: `npm test` or `npx vitest run`
- **Target Directories**: `src/test/`
  - `src/test/scoring-engine.test.ts` (Tier 1: Math bounds, LCSP formulas, temerity thresholds)
  - `src/test/simulator-math.test.ts` (Tier 1: Economic simulator calculations and edge cases)
  - `src/test/schemas.test.ts` (Tier 2: Zod schema validations)
  - `src/test/security.test.ts` (Tier 2: XSS sanitization, tenant security invariants)
  - `src/test/report-normalization.test.ts` (Tier 2: Report JSON traversal and solvencia normalization)
  - `src/test/economic-simulator.test.tsx` (Tier 3: Simulator UI component, slider interactions, budget sync)
  - `src/test/use-auth.test.ts` (Tier 3: Auth context and demo expiration guards)
  - `src/test/use-company-profile.test.ts` (Tier 3: Profile state management, company switching)
  - `src/test/report-export.test.ts` (Tier 4: Word/PDF generation without `[object Object]` or XSS)
  - `src/test/contingency.test.ts` (Tier 4: AI fallback models and error boundary resilience)

## Coverage Thresholds
- Tier 1: ≥5 per feature calculation
- Tier 2: ≥5 boundary & corner cases per schema/normalizer
- Tier 3: Pairwise coverage of UI and hook states
- Tier 4: Real-world tender export and multi-tenant workflows
- Acceptance: 100% of tests passing with zero failures.
