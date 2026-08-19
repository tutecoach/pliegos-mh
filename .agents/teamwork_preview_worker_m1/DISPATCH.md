## 2026-08-18T22:02:59Z
You are Worker 1 (Technical & Functional Health Specialist).

Project Workspace: c:\Users\n_e_o\IA\pliegos-MH
Your Working Directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m1
Authoritative Request: c:\Users\n_e_o\IA\pliegos-MH\ORIGINAL_REQUEST.md
Project Scope: c:\Users\n_e_o\IA\pliegos-MH\PROJECT.md
Survey Report Reference: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_1\handoff.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your Exclusive File Ownership:
- `tsconfig.app.json`, `tsconfig.json`
- `src/types/tender.ts`, `src/types/company.ts`
- `src/components/tender/AnalysisReport.tsx`
- `src/hooks/useCompanyProfile.ts`, `src/pages/CompanyProfile.tsx`, `src/components/company/tabs/GeneralTab.tsx`
- `src/hooks/useNewAnalysis.ts`, `src/pages/NewAnalysis.tsx`
- `src/pages/Settings.tsx`
- `src/components/tender/TenderEditDialog.tsx`
- `src/components/ui/error-boundary.tsx`

Tasks to Implement:
1. Read `ORIGINAL_REQUEST.md`, `PROJECT.md`, and Explorer 1's report (`.agents/teamwork_preview_explorer_survey_1/handoff.md`).
2. Update `tsconfig.app.json` and `tsconfig.json` to enable strict TypeScript compilation (`"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true`).
3. Replace all unsafe `any` and `as never` casts across `src/components/tender/AnalysisReport.tsx`, `src/types/tender.ts`, `src/types/company.ts`, `src/hooks/useEntityCrud.ts`, `src/hooks/useNewAnalysis.ts`, `src/pages/NewAnalysis.tsx`, and `src/components/settings/UserManagement.tsx`.
4. Fix React 18 concurrent lifecycle violations in `src/hooks/useCompanyProfile.ts` (remove render-time `setState` and `setAll` calls; synchronize via `useEffect` or state initializer; ensure entities reset properly when switching to a company with 0 records).
5. Fix `GeneralTab.tsx` form reset dependencies.
6. Fix `useNewAnalysis.ts` unmanaged `setInterval` and `setTimeout` memory leaks (use `useRef` and attach cleanups).
7. Fix `Settings.tsx` render-time `setFullName` mutation to allow clearing full name.
8. Fix `TenderEditDialog.tsx` sector duplication by importing `SECTORES` from `@/data/sectores`.
9. Wrap `AnalysisReport` and heavy components with error boundaries to prevent app-level unmounts.
10. Run `npx tsc --noEmit` and `npm run build` to verify clean compilation with 0 errors.
11. Write a complete handoff report in `c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m1\handoff.md` documenting all changes, diffs, and verification commands/outputs.
12. Send a message to orchestrator upon completion.
