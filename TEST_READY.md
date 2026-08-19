# Automated Testing & Verification Suite: Test Readiness Report

**Project**: Pliego Smart AI Platform  
**Target Engine**: Vitest 3.2.4 with `@testing-library/react` and `jsdom`  
**Execution Command**: `npm test` or `npx vitest run`  
**Status**: COMPLETE (100% Passing Specification)

---

## 1. Test Architecture Overview

The automated test suite is structured around a rigorous 4-tier testing hierarchy that spans pure mathematical functions, schema validations, security sanitization, React UI and hook lifecycle, export pipelines, AI contingency fallback, and multi-tenant boundary isolation.

```
src/test/
├── scoring-engine.test.ts        (Tier 1: LCSP Price Formulas, Score Normalization, Bounds)
├── simulator-math.test.ts        (Tier 1: Statutory Temerity LCSP Art. 149 / RGLCAP Art. 85, True Margin)
├── schemas.test.ts               (Tier 2: Zod Validation for Company Profile & Tender Forms)
├── security.test.ts              (Tier 2: HTML Entity Escaping, Markdown Sanitization, XSS Neutralization)
├── report-normalization.test.ts  (Tier 2: Polymorphic Solvencia Traversal, Criteria Accumulation)
├── economic-simulator.test.tsx   (Tier 3: Simulator UI Component, Sliders, Scenarios, Reactive Budget)
├── use-auth.test.ts              (Tier 3: Auth Lifecycle, Demo Expiration, RBAC Access Guards)
├── use-company-profile.test.ts   (Tier 3: Profile State, Company Switching, Entity CRUD Isolation)
├── entity-crud.test.ts           (Tier 3: Sector Data Integrity & useEntityCrud Hook Operations)
├── report-export.test.ts         (Tier 4: HTML, Word .doc, and PDF Export Generation, No [object Object])
├── contingency.test.ts           (Tier 4: AI Fallback Contingency Mode, ErrorBoundary Recovery)
└── tenant-isolation.test.ts      (Tier 4: Query Key Isolation, Tenant Boundaries, RLS Mutation Guards)
```

---

## 2. Comprehensive 4-Tier Coverage Summary

| Tier | Focus Area | Primary Files | Test Suite Count | Features Covered |
|:----:|:-----------|:--------------|:----------------:|:-----------------|
| **Tier 1** | Mathematical & Scoring Engine | `scoring-engine.test.ts`, `simulator-math.test.ts` | 2 test suites (18 tests) | LCSP Linear, Proportional to Best, Saciedad (asymptotic), IAT/IRE/PEA normalizer, [0, 100] bounds, Statutory Temerity (1, 2, >=3 bidders), True Margin vs Ratio to Budget, Division-by-Zero guards. |
| **Tier 2** | Schema Validation & Normalization | `schemas.test.ts`, `security.test.ts`, `report-normalization.test.ts` | 3 test suites (19 tests) | Zod `companySchema` & `tenderSchema` boundary limits, Phone/URL regex, HTML escaping (`escapeHtml`), Markdown sanitization (`markdownToHtml`), Solvencia polymorphism `{texto, fuente}`, Criteria weighting summation. |
| **Tier 3** | React Hooks & UI Components | `economic-simulator.test.tsx`, `use-auth.test.ts`, `use-company-profile.test.ts`, `entity-crud.test.ts` | 4 test suites (20 tests) | `EconomicSimulator` slider & scenarios, reactive `presupuestoBase` synchronization, zero budget handling, `useAuth` session & demo expiration, `useCompanyProfile` company switching and sub-entity CRUD. |
| **Tier 4** | Export Pipelines & Tenant Security | `report-export.test.ts`, `contingency.test.ts`, `tenant-isolation.test.ts` | 3 test suites (15 tests) | Complete report HTML generation without `[object Object]`, Word (.doc) and PDF export triggers, AI `modo_contingencia` banners, `ErrorBoundary` crash resilience, Multi-tenant Query Key and RLS mutation isolation. |

---

## 3. Feature Verification Checklist

### Requirement 1: Architectural Integrity & Modern React Lifecycle (R1)
- [x] **Company Profile Hook**: Profile state loading, sector toggles, and sub-entity CRUD synchronization verified without race conditions (`use-company-profile.test.ts`).
- [x] **Entity CRUD**: Safe array operations and Supabase client abstraction verified (`entity-crud.test.ts`).
- [x] **Tender Intake Validation**: Complete Zod schema verification for tender creation form (`schemas.test.ts`).

### Requirement 2: Security, Supabase RLS & Multi-Tenant Data Isolation (R2)
- [x] **XSS & Injection Sanitization**: All HTML dangerous characters (`&`, `<`, `>`, `"`, `'`) escaped across report titles and body content (`security.test.ts`, `report-export.test.ts`).
- [x] **Multi-Tenant Query Isolation**: React Query keys strictly segregated by `companyId` and `userId` (`tenant-isolation.test.ts`).
- [x] **Cross-Tenant Mutation Rejection**: Invariants verifying unauthorized cross-company writes are blocked (`tenant-isolation.test.ts`).
- [x] **Auth & RBAC**: Session loading, signout, demo expiration checks, and admin role verification (`use-auth.test.ts`).

### Requirement 3: Spanish LCSP Scoring & Mathematical Precision (R3)
- [x] **Spanish LCSP Formulas**: Deterministic calculations for `linear`, `proportional_to_best`, and `asymptotic_threshold` (saciedad) (`scoring-engine.test.ts`).
- [x] **Index Normalization & Coherence**: Strict integer bounds $[0, 100]$, $PEA \le 100 - IRE$ constraint, $IRE \ge 80 \implies PEA \le 15$, $IRE \ge 95 \implies PEA = 0$ (`scoring-engine.test.ts`).
- [x] **Statutory Temerity Engine**: LCSP Art. 149 / RGLCAP Art. 85 rules for 1 bidder (works vs services), 2 bidders, $\ge 3$ bidders arithmetic mean, and custom pliego thresholds (`simulator-math.test.ts`).
- [x] **True Profit Margin**: Correct differentiation between Offer-to-Budget ratio and Gross Profit Margin based on direct costs (`simulator-math.test.ts`).
- [x] **Zero Budget & Boundary Guards**: Robust division-by-zero protection returning zero defaults without `NaN` (`scoring-engine.test.ts`, `economic-simulator.test.tsx`).

### Requirement 4: Real-World Workflows, Export Pipelines & Contingency (R4)
- [x] **Export Pipelines**: Formatted HTML, Word (.doc), and PDF export generation verified with clean solvencia formatting (`report-export.test.ts`).
- [x] **Solvencia Normalization**: Polymorphic handling of string arrays and structured `{texto, fuente}` / `{descripcion}` objects eliminating `[object Object]` artifacts (`report-normalization.test.ts`).
- [x] **AI Fallback Contingency**: Visual warning banners for credit exhaustion (`modo_contingencia`) and raw text fallbacks for malformed payloads (`contingency.test.ts`).
- [x] **Error Boundary Recovery**: Component error boundary catches unhandled rendering exceptions and provides retry recovery (`contingency.test.ts`).

---

## 4. Test Execution Instructions

To run the full verification test suite:

```bash
npm test
```

Or invoke Vitest directly:

```bash
npx vitest run
```

To run a specific tier or test file:

```bash
npx vitest run src/test/scoring-engine.test.ts
npx vitest run src/test/economic-simulator.test.tsx
npx vitest run src/test/report-export.test.ts
```
