# Project: Pliego Smart AI Comprehensive Hardening & Verification

## Architecture
- **Frontend Stack**: React 18.3.1, TypeScript 5.8.3, Vite 5.4.19 (SWC plugin), Tailwind CSS 3.4.17, shadcn/ui (Radix UI), Lucide React, @tanstack/react-query 5.83.0, React Router DOM 6.30.1.
- **Backend / BaaS**: Supabase (Auth, PostgreSQL DB with RLS, Storage Buckets, Deno Edge Functions).
- **Core Modules**:
  1. `Auth & RBAC`: Session lifecycle, role verification (`admin` vs `user`), demo expiration.
  2. `Company Profile Engine`: Fiscal, financial, classification, team, equipment, certifications, and experience.
  3. `Tender Intake & Ingestion`: PDF upload, file validation, storage, metadata parsing.
  4. `4-Layer AI Tender Analysis`: Extraction of administrative, technical, evaluation criteria, and scoring indices (IAT, IRE, PEA).
  5. `Economic Simulator Engine`: LCSP price scoring formulas, abnormal tender/temerity thresholds, discount optimization.
  6. `Technical Memory Generator`: Markdown generation for technical bid proposals, token budget management.
  7. `Document Export Engine`: PDF and Word generation with HTML entity escaping and structured solvencia formatting.
  8. `Administration Hub`: User management, tenant links, demo request approvals.

## Code Layout
- `src/components/` — UI components organized by domain (`auth`, `company`, `dashboard`, `settings`, `tender`, `ui`).
- `src/contexts/` — React Context providers (`AuthContext.tsx`, `LanguageContext.tsx`).
- `src/data/` — Static domain data (`sectores.ts`).
- `src/hooks/` — React Query and custom hooks (`useCompanyProfile.ts`, `useCompanyQueries.ts`, `useEntityCrud.ts`, `useNewAnalysis.ts`, `useReportQuery.ts`, `useTechnicalMemory.ts`).
- `src/lib/` — Pure logic utilities (`scoring-engine.ts`, `export-utils.ts`, `report-export.ts`, `company-setup.ts`, `utils.ts`).
- `src/pages/` — Top-level routes (`Dashboard.tsx`, `CompanyProfile.tsx`, `NewAnalysis.tsx`, `ReportView.tsx`, `TechnicalMemory.tsx`, `History.tsx`, `Settings.tsx`, `Login.tsx`, etc.).
- `src/schemas/` — Zod data validation schemas (`company.schema.ts`, `tender.schema.ts`).
- `src/test/` — Vitest test suites (Tiers 1-4).
- `src/types/` — Shared TypeScript type definitions (`company.ts`, `tender.ts`, `database.types.ts`).
- `supabase/functions/` — Edge functions (`analyze-tender`, `generate-memory`, `delete-tender`, `manage-company-users`).
- `supabase/migrations/` — PostgreSQL DDL, triggers, and RLS policies.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Strict TypeScript Configuration | Enable `"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true` | M1 | survey |
| 2 | Eliminate Unsafe Types & Any Casts | Strongly type `AnalysisReport`, `EconomicSimulator`, `useEntityCrud`, `report-export`, `useNewAnalysis` | M1 | survey |
| 3 | React 18 Lifecycle Fixes | Fix render-time `setState`/`setAll` in `useCompanyProfile.ts` and `Settings.tsx` | M1 | survey |
| 4 | Memory Leak & Interval Cleanup | Fix unmanaged polling `setInterval` & `setTimeout` in `useNewAnalysis.ts` | M1 | survey |
| 5 | Presupuesto Sync in Simulator | Fix async prop sync for `presupuestoBase` in `EconomicSimulator.tsx` | M1 | survey |
| 6 | React Query Cache Alignment | Align company switcher invalidation keys with `useCompanyProfile` queries | M1 | survey |
| 7 | Sector Import Deduplication | Use `@/data/sectores` in `TenderEditDialog.tsx` | M1 | survey |
| 8 | Component Error Boundaries | Wrap `EconomicSimulator` and `AnalysisReport` with isolated error boundaries | M1 | survey |
| 9 | Default Signup Role Fix | Trigger `handle_new_user()` assigns `user` role (only first user is admin) | M2 | survey |
| 10 | user_roles RLS Lockdown | Restrict `user_roles` mutations to admins, preventing client self-escalation | M2 | survey |
| 11 | profiles Protection Trigger | Enforce `enforce_profile_update_security()` trigger on `company_id`, `plan_tier`, `demo_expires_at` | M2 | survey |
| 12 | user_companies Policy Security | Lock down `user_companies` so only owners/admins can create company links | M2 | survey |
| 13 | Resource UPDATE WITH CHECK | Add `WITH CHECK (company_id = get_user_company_id(auth.uid()))` to projects, tenders, memories | M2 | survey |
| 14 | analysis_reports UPDATE Policy | Add missing `UPDATE` policy to allow retry/re-analysis client mutations | M2 | survey |
| 15 | storage.objects DELETE Policy | Add missing `DELETE` policy for `tender-documents` storage bucket | M2 | survey |
| 16 | Edge Function JWT Verification | Enable `verify_jwt = true` in `supabase/config.toml` for all functions | M2 | survey |
| 17 | Edge Function Tenant Authorization | Validate user belongs to report's company in `analyze-tender` | M2 | survey |
| 18 | HTML & Title XSS Sanitization | Sanitize markdown entities and escape document titles in `export-utils.ts` and `report-export.ts` | M2 | survey |
| 19 | Pure Scoring Engine Module | Implement `src/lib/scoring-engine.ts` with Spanish LCSP price formulas (linear, proportional, saciedad) | M3 | survey |
| 20 | Bounded & Coherent IAT/IRE/PEA Math | Enforce $[0, 100]$ bounds, NaN guards, integer rounding, and $PEA \le 100 - IRE$ coherence | M3 | survey |
| 21 | Statutory Temerity Engine | Implement LCSP Art. 149 / RGLCAP Art. 85 multi-bidder criteria and custom threshold support | M3 | survey |
| 22 | Economic Simulator Refactor | Connect to `scoring-engine.ts`, fix "Margen Bruto" misnomer, handle 0-budget guards | M3 | survey |
| 23 | ReportView Simulator Link | Pass `criteriosEconomicos` prop from `reportData.criterios_adjudicacion` in `ReportView.tsx` | M3 | survey |
| 24 | Solvencia Structured Export Fix | Handle `{texto, fuente}` objects in `report-export.ts` to eliminate `[object Object]` | M3 | survey |
| 25 | Memory Token Budget Alignment | Increase `generate-memory` token budget or calibrate prompt to prevent truncation | M3 | survey |
| 26 | Tier 1 Math & Formula Unit Tests | Tests for `scoring-engine.ts` (LCSP price formulas, bounds, temerity, division-by-zero) | M4 | survey |
| 27 | Tier 2 Schema & Normalization Tests | Tests for Zod validation, currency formatting, XSS prevention, solvencia parsing | M4 | survey |
| 28 | Tier 3 React Hook & Component Tests | Tests for `EconomicSimulator.tsx`, `useAuth`, `useCompanyProfile`, `useNewAnalysis` | M4 | survey |
| 29 | Tier 4 Integration & Isolation Tests | Tests for report export pipelines, contingency fallbacks, and tenant boundary isolation | M4 | survey |
| 30 | Production Build & TypeScript Gate | Pass `npx tsc --noEmit` and `npm run build` cleanly | M5 | survey |
| 31 | Adversarial Hardening (Tier 5) | White-box adversarial test cases and edge stress testing | M5 | survey |
| 32 | Forensic Integrity Audit | Independent binary integrity verification across all modules | M5 | survey |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Technical & Functional Health Refactoring (R1) | Features 1-8 | none | DONE |
| M2 | Security & Supabase RLS Hardening (R2) | Features 9-18 | none | DONE |
| M3 | Calculation Engine & Math Verification (R3) | Features 19-25 | M1 | DONE |
| M4 | Automated Testing & Verification Suite (R4) | Features 26-29 | M1, M2, M3 | DONE |
| M5 | Final E2E Pass, Hardening & Forensic Audit | Features 30-32 | M1, M2, M3, M4 | DONE |

## Interface Contracts
### `src/lib/scoring-engine.ts` (Pure Functional Math Interface)
- `calculateEconomicScore(presupuesto: number, bajaPercent: number, maxPoints: number, formula?: 'linear' | 'proportional_to_best' | 'asymptotic_threshold', customMaxBaja?: number): { score: number; oferta: number; maxPoints: number }`
- `calculateTemerityThreshold(presupuesto: number, customThresholdPercent?: number): { thresholdAmount: number; isAbnormal: boolean }`
- `normalizeScoring(raw: { iat?: number; ire?: number; pea?: number; recomendacion?: string }): { iat: number; ire: number; pea: number; recomendacion: 'alta' | 'media' | 'baja' | 'no_recomendable' }`
- `calculateTrueMargin(presupuesto: number, oferta: number, directCosts?: number): { ratioToBudgetPercent: number; grossMarginPercent: number | null }`

### `src/types/tender.ts` & `src/types/company.ts`
- Unified `ReportData`, `ScoringData`, `CriterioAdjudicacion`, `SolvenciaItem` interfaces shared across all components and export utilities.
