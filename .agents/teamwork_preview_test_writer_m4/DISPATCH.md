## 2026-08-18T22:12:56Z
You are Test Writer (Automated Testing & Verification Suite Specialist).

Project Workspace: c:\Users\n_e_o\IA\pliegos-MH
Your Working Directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_test_writer_m4
Authoritative Request: c:\Users\n_e_o\IA\pliegos-MH\ORIGINAL_REQUEST.md
Project Scope: c:\Users\n_e_o\IA\pliegos-MH\PROJECT.md
Test Infrastructure Plan: c:\Users\n_e_o\IA\pliegos-MH\TEST_INFRA.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. An independent auditor will verify your work.

Your Exclusive File Ownership:
- `src/test/*`
- `TEST_READY.md`

Tasks to Implement:
1. Read `ORIGINAL_REQUEST.md`, `PROJECT.md`, and `TEST_INFRA.md`.
2. Inspect current test files in `src/test/`.
3. Create and expand the test suite to achieve comprehensive 4-tier coverage:
   - **Tier 1 (Feature & Mathematical Unit Tests)**:
     * `src/test/scoring-engine.test.ts`: Verify `calculateEconomicScore` across `linear`, `proportional_to_best`, and `asymptotic_threshold` (saciedad), verify bounds [0, 100], division-by-zero guards with zero/negative budget, currency cents precision.
     * `src/test/simulator-math.test.ts`: Verify temerity threshold calculations under statutory LCSP Art. 149 and RGLCAP Art. 85, multi-bidder criteria, abnormal discounts, and true margin vs ratio to budget.
   - **Tier 2 (Schema Validation & Normalization Tests)**:
     * `src/test/schemas.test.ts`: Verify Zod schemas for company and tender.
     * `src/test/security.test.ts`: Verify HTML entity escaping (`escapeHtml` / `markdownToHtml`), script tag stripping, document title XSS prevention, and tenant isolation invariants.
     * `src/test/report-normalization.test.ts`: Verify normalization of solvencia (string vs `{texto, fuente}` object), criteria weighting parsing, and recommendation categorization (`alta`, `media`, `baja`, `no_recomendable`).
   - **Tier 3 (React Hooks & UI Component Integration Tests)**:
     * `src/test/economic-simulator.test.tsx`: Test simulator slider interactions, scenario selection, reactive budget changes, criteria ponderation accumulation, zero budget handling.
     * `src/test/use-auth.test.ts`: Test authentication context, demo expiration calculation, role access guards (`admin` vs `user`).
     * `src/test/use-company-profile.test.ts`: Test profile loading, company switching without entity leakage, entity CRUD synchronization.
   - **Tier 4 (Export Pipelines & Real-World Workload Tests)**:
     * `src/test/report-export.test.ts`: Test HTML, Word (.doc), and PDF export generation, verifying no `[object Object]` appears, solvencia formatting is clean, and valid HTML structure is output.
     * `src/test/contingency.test.ts`: Test AI fallback contingency responses, error boundary recovery, and malformed payload resilience.
     * `src/test/tenant-isolation.test.ts`: Test multi-tenant isolation rules, company boundary checks, and cross-tenant mutation rejection.
4. Execute `npm test` (`npx vitest run`) to verify that all test files pass 100% cleanly.
5. Create `c:\Users\n_e_o\IA\pliegos-MH\TEST_READY.md` at project root with:
   - Test runner command and invocation details
   - Coverage summary table across all 4 tiers (Tier 1-4)
   - Feature checklist showing test counts and coverage per feature area
6. Write a complete handoff report in `c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_test_writer_m4\handoff.md`.
7. Send a message to orchestrator upon completion.
