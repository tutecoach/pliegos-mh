# Report — Calculation Engines, Math Verification & Testing Infrastructure Audit (R3 & R4)

**Specialist**: Explorer 3 (Calculation Engine, Math Verification & Testing Specialist)  
**Date**: 2026-08-18  
**Scope**: Requirements R3 (Quality & Calculation Engine Verification) & R4 (Automated Testing & Verification Suite)  
**Target Directory**: `c:\Users\n_e_o\IA\pliegos-MH`  

---

## Executive Summary

A comprehensive technological and mathematical audit was performed on Pliego Smart's calculation engines, scoring models (IAT, IRE, PEA), economic simulation algorithms, technical memory generation pipelines, and automated testing infrastructure.

### Key Audit Findings:
1. **Economic Simulator Flaws (`EconomicSimulator.tsx:20-34`)**:
   - Hardcoded arbitrary 30% divisor in economic scoring formula (`(bajaPercent / 30) * maxEconPoints`) with no support for real Spanish LCSP procurement price formulas (proportional, threshold/asymptotic, or polynomial).
   - Hardcoded 25% temerity threshold (`presupuesto * 0.75`), ignoring statutory LCSP Art. 149 / RGLCAP Art. 85 multi-bidder criteria and extracted pliego clauses.
   - Conceptual financial misnomer: `(100 - bajaPercent)` is labeled as "Margen Bruto" (Gross Margin), when it represents Offer as a Percentage of Base Budget.
   - Type coercion vulnerability when accumulating string ponderations (`0 + "60"` $\rightarrow$ `"060"`), and division by zero producing `NaN` when budget is zero or empty.
   - Prop omission in `ReportView.tsx:94`, which renders `<EconomicSimulator />` without `criteriosEconomicos`, defaulting to a static 50 points.

2. **Scoring Model Bounds & Coherence (`analyze-tender/index.ts`, `AnalysisReport.tsx`)**:
   - IAT (Índice de Adecuación Técnica), IRE (Índice de Riesgo de Exclusión), and PEA (Probabilidad Estimada de Adjudicación) lack deterministic bounding $[0, 100]$, integer rounding, and mathematical coherence validation (e.g. enforcing that $PEA \le 100 - IRE$ so that a high exclusion risk forces award probability to zero).
   - Contingency fallback mode returns static numbers (`50, 50, 40`) rather than dynamic company-to-tender heuristic matching.

3. **Document Export Bug (`report-export.ts:86`)**:
   - Solvencia items formatted as `{texto, fuente}` are cast via `String(item)`, rendering literal `[object Object]` in exported Word/PDF documents.

4. **Technical Memory Generation Bottleneck (`generate-memory/index.ts:153`)**:
   - The edge function requests a 1,200 to 1,800 word memory but limits `max_tokens` to `2200` (~1,400 Spanish words), creating a high risk of truncated responses.

5. **Testing Suite Status**:
   - Vitest 3.2.4 is operational with 4 test files (54 tests passing) covering basic schemas, entity CRUD, and report export.
   - **Zero test coverage** exists for the economic calculation engine, scoring normalizers, mathematical edge cases, authentication state machines, or memory generation hooks.

---

## 1. Observation

Direct code observations with exact file paths and line numbers:

### Obs 1.1: Economic Simulator Calculation Engine
- **File**: `src/components/tender/EconomicSimulator.tsx` (Lines 20–34)
```typescript
20:   const simulation = useMemo(() => {
21:     const oferta = presupuesto * (1 - bajaPercent / 100);
22:     const umbralTemeraria = presupuesto * 0.75;
23:     const esTemeraria = oferta < umbralTemeraria;
24:     const maxEconPoints = criteriosEconomicos.reduce((acc: number, c: any) => acc + (c.ponderacion || 0), 0) || 50;
25:     const puntuacionEcon = Math.max(0, (bajaPercent / 30) * maxEconPoints);
26:     const puntuacionFinal = Math.min(puntuacionEcon, maxEconPoints);
27:     const rentabilidad = ((presupuesto - oferta) / presupuesto) * 100;
28:     let riesgo: "bajo" | "medio" | "alto" | "critico";
29:     if (bajaPercent < 8) riesgo = "bajo";
30:     else if (bajaPercent < 15) riesgo = "medio";
31:     else if (bajaPercent < 25) riesgo = "alto";
32:     else riesgo = "critico";
33:     return { oferta, esTemeraria, puntuacionFinal, maxEconPoints, rentabilidad, riesgo, umbralTemeraria };
34:   }, [bajaPercent, presupuesto, criteriosEconomicos]);
```
- **File**: `src/components/tender/EconomicSimulator.tsx` (Line 85)
```typescript
85:   <p className="text-2xl font-bold">{(100 - bajaPercent).toFixed(1)}%</p>
```
- **File**: `src/pages/ReportView.tsx` (Line 94)
```typescript
94:   <EconomicSimulator presupuestoBase={tender.contract_amount ? Number(tender.contract_amount) : undefined} />
```
*(Notice `criteriosEconomicos` prop is omitted)*

### Obs 1.2: Scoring Engine Tool Calling & Persistence
- **File**: `supabase/functions/analyze-tender/index.ts` (Lines 408–428, 639–652, 795–803, 917–919)
```typescript
639: scoring: {
640:   type: "object",
641:   properties: {
642:     iat: { type: "number", description: "Índice de Adecuación Técnica 0-100 calculado con datos reales" },
643:     ire: { type: "number", description: "Índice de Riesgo de Exclusión 0-100 basado en requisitos concretos del pliego" },
644:     pea: { type: "number", description: "Probabilidad Estimada de Adjudicación 0-100" },
...
795: scoring: {
796:   iat: 50,
797:   ire: 50,
798:   pea: 40,
...
917:   iat_score: reportData.scoring?.iat || 0,
918:   ire_score: reportData.scoring?.ire || 0,
919:   pea_score: reportData.scoring?.pea || 0,
```
- **File**: `src/components/tender/AnalysisReport.tsx` (Lines 23–39)
```typescript
23: const ScoreGauge = ({ label, value, detail, icon: Icon }: { label: string; value: number; detail?: string; icon: any }) => {
24:   const color = value >= 70 ? "text-green-600" : value >= 40 ? "text-yellow-600" : "text-destructive";
25:   const bgColor = value >= 70 ? "bg-green-500" : value >= 40 ? "bg-yellow-500" : "bg-destructive";
26:   return (
...
36:       <Progress value={value} className={`h-2 [&>div]:${bgColor}`} />
```

### Obs 1.3: Document Solvencia Export Object Serialization
- **File**: `src/lib/report-export.ts` (Lines 83–89)
```typescript
83:   for (const [tipo, items] of Object.entries(data.solvencia)) {
84:     sections.push(`<h3>${escHtml(tipo)}</h3><ul>`);
85:     const list = Array.isArray(items) ? items : [items];
86:     for (const item of list) sections.push(`<li>${escHtml(String(item))}</li>`);
87:     sections.push(`</ul>`);
88:   }
```
*(When `item` is `{ texto: "3 contratos...", fuente: "Pliego Administrativo" }`, `String(item)` becomes `[object Object]`)*

### Obs 1.4: Technical Memory Token Limit Mismatch
- **File**: `supabase/functions/generate-memory/index.ts` (Lines 133, 147–154)
```typescript
133: Genera la memoria técnica completa en Markdown, adaptada al sector ${sector}, maximizando la puntuación en criterios de juicio de valor. Debe ser concreta y ejecutiva (entre 1.200 y 1.800 palabras).
...
147: model: "google/gemini-3-flash-preview",
148: messages: [
149:   { role: "system", content: systemPrompt },
150:   { role: "user", content: userPrompt },
151: ],
152: temperature: 0.3,
153: max_tokens: 2200,
```

### Obs 1.5: Existing Test Suite
- **File**: `vitest.config.ts` (Lines 7–12)
- **Command execution**: `npm test` (`vitest run`)
- **Result**: 4 test files, 54 tests, 0 failures.
  - `src/test/example.test.ts` (1 test)
  - `src/test/schemas.test.ts` (20 tests)
  - `src/test/entity-crud.test.ts` (10 tests)
  - `src/test/report-export.test.ts` (23 tests)

---

## 2. Logic Chain & Mathematical Analysis

### 2.1 Economic Simulator Discrepancies & Spanish Public Procurement (LCSP) Law
1. **Scoring Function Discrepancy**:
   - In `EconomicSimulator.tsx:25`, the formula is $P(b) = \min\left(P_{max}, \frac{b}{30} \times P_{max}\right)$, where $b$ is the discount percentage (`bajaPercent`).
   - Under Spanish LCSP (Ley 9/2017) and standard Public Procurement directives, public tenders apply distinct price evaluation formulas:
     - **Proportional to Best Offer (Fórmula Proporcional a la Mejor Oferta)**:
       $$P_i = P_{max} \times \frac{B_i}{B_{max}} \quad \text{or} \quad P_i = P_{max} \times \frac{P_{min}}{P_i}$$
     - **Linear Proportional between Budget and Minimum Price**:
       $$P_i = P_{max} \times \left(1 - \frac{P_i - P_{min}}{P_{base} - P_{min}}\right)$$
     - **Asymptotic / Threshold Formula (Fórmula con Umbral de Saciedad)**:
       $$P_i = P_{max} \times \left(\frac{B_i}{B_{umbral}}\right)^\alpha \quad (\alpha \in [0.5, 1])$$
   - Hardcoding `30` as the maximum discount creates artificial flat zones: any discount between 30% and 40% yields zero additional score, while any discount between 0% and 1% creates unrealistic marginal jumps.

2. **Abnormal/Temerity Threshold (Baja Temeraria)**:
   - In `EconomicSimulator.tsx:22`, `const umbralTemeraria = presupuesto * 0.75` hardcodes a 25% discount threshold.
   - Statutory rules (LCSP Art. 149.2 and RGLCAP Art. 85) establish:
     - For 1 bidder: abnormally low if discount $> 25\%$ (works) or $> 20\%$ (services).
     - For 2 bidders: abnormally low if second bid is $> 20\%$ lower than the first bid.
     - For $\ge 3$ bidders: abnormally low if bid is $> 10$ percentage points lower than the arithmetic mean of all valid bids (or $> 2.5 \times \sigma$ standard deviations).
   - In addition, pliegos routinely specify their own threshold formula in the PCAP (e.g., 10%, 15%, or polynomial formulas). Hardcoding 25% without allowing pliego-derived or customizable thresholds misleads the bidder.

3. **Margen Bruto Misnomer**:
   - In `EconomicSimulator.tsx:85`, displaying `(100 - bajaPercent)%` as "Margen Bruto" is a false financial metric.
   - A bidder with a 10% discount on a 100,000€ budget tenders for 90,000€. Their margin is $\frac{90,000 - \text{Direct Costs}}{90,000}$, not 90%. The UI must label this as "Precio respecto al Presupuesto Base" (% sobre Base) or provide a true cost-margin input.

4. **Division by Zero & Float Precision**:
   - When `presupuesto = 0`, `((presupuesto - oferta) / presupuesto) * 100` evaluates to `(0 - 0) / 0` $\rightarrow$ `NaN`.
   - `oferta` floating point calculation (`presupuesto * (1 - bajaPercent / 100)`) can produce IEEE-754 precision artifacts (`19999.999999999996`). It must be rounded to two decimal places: `Math.round(val * 100) / 100`.

### 2.2 Scoring Engine (IAT, IRE, PEA) Math Verification
1. **Mathematical Incoherence ($PEA \le 100 - IRE$)**:
   - `IAT` $\in [0, 100]$: Technical adequacy based on company capability vs tender requirements.
   - `IRE` $\in [0, 100]$: Risk of administrative or technical exclusion (100 = disqualified).
   - `PEA` $\in [0, 100]$: Overall probability of award.
   - If $IRE = 100$ (disqualification), $PEA$ must mathematically equal $0\%$.
   - The unconstrained LLM output can emit $IAT = 90, IRE = 90, PEA = 80$, which is mathematically invalid.
   - A deterministic post-processing layer must enforce:
     $$PEA_{bounded} = \text{clamp}\left(PEA_{raw} \times \left(1 - \frac{IRE}{100}\right), 0, 100\right)$$
     $$\text{If } IRE \ge 80 \implies PEA \le 15$$
     $$\text{If } IRE \ge 95 \implies PEA = 0$$

2. **Bounding, NaN Guards, and Integer Rounding**:
   - Raw scores from LLM must be sanitized:
     $$\text{score}_{clean} = \text{Math.round}(\text{Math.min}(100, \text{Math.max}(0, \text{Number}(val) \ || \ 0)))$$

### 2.3 Document Export & Stringification
- In `src/lib/report-export.ts:86`, the code assumes all `solvencia` entries are strings. However, `analyze-tender` outputs `{ texto: string, fuente?: string }[]`. The export function fails to unpack `.texto`, resulting in `[object Object]` inside exported Word `.doc` and PDF files.

### 2.4 Testing Infrastructure & Gap Analysis
- Vitest configuration is sound (`vitest.config.ts`, `jsdom`, `@testing-library/react`), but testing is currently restricted to 4 isolated files:
  - 0 tests for `EconomicSimulator` math, boundary cases, zero division, or LCSP formulas.
  - 0 tests for IAT/IRE/PEA score normalizers or recommendation thresholds.
  - 0 tests for Authentication lifecycle hooks and routing guards (`useAuth`, `ProtectedRoute`).
  - 0 tests for Company Profile operations and financial data parsing (`useCompanyProfile`, `company-setup.ts`).
  - 0 tests for `useTechnicalMemory` and `useNewAnalysis` state machines.

---

## 3. Caveats

1. **LLM Non-Determinism**: Even with `temperature: 0.1`, raw AI generation of `iat`, `ire`, `pea` in edge functions can produce subtle fluctuations across runs. A robust deterministic client/edge sanitization layer is mandatory.
2. **Edge Function Runtime Environment**: Supabase Edge Functions run on Deno (`https://deno.land/std@0.168.0`). Tests in Vitest execute under Node.js/jsdom. Edge function logic must be tested either via shared pure TypeScript utility modules or via mocked handler integration tests in Vitest.
3. **No Direct Production Database Writes During Audit**: This audit was strictly read-only and analytical, matching the integrity rules of the inspection phase.

---

## 4. Conclusion & Actionable Architectural Blueprint

To achieve full compliance with Requirements **R3** and **R4**, the following architectural plan is recommended for the implementation phase:

### 4.1 Calculation Engine Architecture (R3)
1. **Create Pure Calculation Module (`src/lib/scoring-engine.ts`)**:
   - Implement `calculateEconomicScore(presupuesto, bajaPercent, maxPoints, method, customMaxBaja)`:
     - Support `linear`, `proportional_to_best`, `asymptotic_threshold` (saciedad).
     - Full division-by-zero guards (`presupuesto <= 0` $\rightarrow$ returns 0).
     - Currency cents rounding (`Math.round(val * 100) / 100`).
   - Implement `calculateTemerityThreshold(presupuesto, thresholdPercent = 25)`:
     - Dynamic threshold support based on pliego metadata.
   - Implement `normalizeScoring(scoring: { iat, ire, pea, recomendacion })`:
     - Clamps all scores to $[0, 100]$ integers.
     - Enforces mathematical coherence: $PEA \le 100 - IRE$.
     - Computes recommendation if missing: `alta` ($PEA \ge 70$), `media` ($40 \le PEA < 70$), `baja` ($20 \le PEA < 40$), `no_recomendable` ($PEA < 20$).

2. **Refactor `EconomicSimulator.tsx`**:
   - Connect to `src/lib/scoring-engine.ts`.
   - Add scenario selector / custom threshold configuration.
   - Fix "Margen Bruto" label to "Oferta respecto a Presupuesto Base" and add optional Direct Cost input for true Gross Margin calculation.
   - Fix `ReportView.tsx` to pass `criteriosEconomicos` from `reportData.criterios_adjudicacion`.

3. **Fix Solvencia Serialization in `report-export.ts`**:
   - Extract `item.texto || String(item)` before passing to `escHtml`.

4. **Harden `generate-memory` Token Budget**:
   - Increase `max_tokens` from `2200` to `4000` or calibrate prompt to 1,000–1,200 words to prevent cutoffs.

### 4.2 Comprehensive 4-Tier Automated Testing Architecture (R4)

```
================================================================================
                       4-TIER TEST ARCHITECTURE (VITEST)
================================================================================
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ Tier 1: Mathematical Calculation & Formula Unit Tests                    │
 │ Files: src/test/scoring-engine.test.ts, src/test/simulator-math.test.ts   │
 │ Focus: [0-100%] bounds, NaN/Zero guards, LCSP formulas, Temerity, Cents │
 └──────────────────────────────────────────────────────────────────────────┘
                                     │
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ Tier 2: Schema Validation & Normalization Tests                          │
 │ Files: src/test/schemas.test.ts, src/test/report-normalization.test.ts   │
 │ Focus: Zod parsing, currency formats, multi-format solvencia & criteria │
 └──────────────────────────────────────────────────────────────────────────┘
                                     │
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ Tier 3: React Hooks & UI Component Integration Tests                     │
 │ Files: src/test/economic-simulator.test.tsx, src/test/use-auth.test.ts,  │
 │        src/test/use-company-profile.test.ts, src/test/memory.test.tsx    │
 │ Focus: React Query hooks, user interactions, currency switches, dialogs  │
 └──────────────────────────────────────────────────────────────────────────┘
                                     │
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ Tier 4: Export Pipelines & Contingency Fallback Tests                    │
 │ Files: src/test/report-export.test.ts, src/test/contingency.test.ts      │
 │ Focus: HTML/Word/PDF exports (XSS, object formatting), AI fallback modes │
 └──────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Verification Method

Independent verification of the audit findings and future implementation:

1. **Verify Existing Tests**:
   ```powershell
   npm test
   ```
   *Expected: All 4 test files pass (54/54 tests).*

2. **Verify Mathematical Engine Edge Cases**:
   - Inspect zero-budget handling:
     `calculateEconomicScore(0, 10, 50)` $\implies$ returns `0` (not `NaN`).
   - Inspect bounds handling:
     `normalizeScoring({ iat: 150, ire: -20, pea: 99 })` $\implies$ returns `{ iat: 100, ire: 0, pea: 99 }`.
   - Inspect coherence:
     `normalizeScoring({ iat: 95, ire: 90, pea: 85 })` $\implies$ returns $PEA \le 10$.

3. **Verify Solvencia Export**:
   - Inspect `reportDataToHtml({ solvencia: { Tecnica: [{ texto: "3 obras", fuente: "Pliego" }] } }, "Test")`
   - Output must contain `<li>3 obras</li>` and NOT `<li>[object Object]</li>`.

4. **Verify Type-Check & Build**:
   ```powershell
   npx tsc --noEmit
   npm run build
   ```

---

## 6. Feature Inventory for PROJECT.md

| Module / Feature | Status | Defect / Enhancement Identified | Target Milestone |
|---|---|---|---|
| **Scoring Engine (IAT/IRE/PEA)** | Defective | Unbounded scores, lack of mathematical coherence ($PEA \le 100 - IRE$), static fallback scores | Refactor & Hardening |
| **Economic Simulator** | Defective | Hardcoded 30% discount divisor, hardcoded 25% temerity, gross margin label misnomer, NaN on 0 budget | Refactor & Hardening |
| **Report View Simulator Link** | Missing Prop | `ReportView.tsx` omits `criteriosEconomicos` prop to `EconomicSimulator` | Fix |
| **Report Export Pipeline** | Buggy | Solvencia structured items render `[object Object]` in Word/PDF export | Fix |
| **Technical Memory Generation** | At Risk | Token ceiling (`max_tokens: 2200`) too low for 1,800 word prompt | Edge Function Tuning |
| **Automated Test Suite (R4)** | Incomplete (4/12 suites) | Missing tests for Math Engine, Simulator, Auth, Profile CRUD, and Memory pipelines | Test Suite Expansion |
