## 2026-08-18T22:03:00Z
You are Worker 3 (Calculation Engine, Math & Simulator Specialist).

Project Workspace: c:\Users\n_e_o\IA\pliegos-MH
Your Working Directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m3
Authoritative Request: c:\Users\n_e_o\IA\pliegos-MH\ORIGINAL_REQUEST.md
Project Scope: c:\Users\n_e_o\IA\pliegos-MH\PROJECT.md
Survey Report Reference: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_3\handoff.md

Your Exclusive File Ownership:
- `src/lib/scoring-engine.ts`
- `src/components/tender/EconomicSimulator.tsx`
- `src/pages/ReportView.tsx`
- `src/lib/report-export.ts`
- `supabase/functions/generate-memory/index.ts`

Tasks to Implement:
1. Read `ORIGINAL_REQUEST.md`, `PROJECT.md`, and Explorer 3's report (`.agents/teamwork_preview_explorer_survey_3/handoff.md`).
2. Create pure mathematical module `src/lib/scoring-engine.ts`:
   - Implement `calculateEconomicScore(presupuesto, bajaPercent, maxPoints, method, customMaxBaja)` supporting:
     * `linear` (default with customizable max discount)
     * `proportional_to_best` (Spanish LCSP standard)
     * `asymptotic_threshold` (fórmula con umbral de saciedad)
     * Division-by-zero guards (`presupuesto <= 0` returns 0).
     * Currency cents rounding (`Math.round(val * 100) / 100`).
   - Implement `calculateTemerityThreshold(presupuesto, customThresholdPercent = 25, options)` supporting multi-bidder criteria and custom threshold.
   - Implement `normalizeScoring(scoring: { iat, ire, pea, recomendacion })`:
     * Bounds all scores to integer $[0, 100]$.
     * NaN / undefined fallback guards.
     * Mathematical coherence enforcement: $PEA \le 100 - IRE$, and if $IRE \ge 80 \implies PEA \le 15$, if $IRE \ge 95 \implies PEA = 0$.
     * Recommendation classification: `alta` ($PEA \ge 70$), `media` ($40 \le PEA < 70$), `baja` ($20 \le PEA < 40$), `no_recomendable` ($PEA < 20$).
   - Implement `calculateTrueMargin(presupuesto, oferta, directCosts)` to correctly distinguish Oferta % sobre Base from true Gross Profit Margin.
3. Refactor `src/components/tender/EconomicSimulator.tsx`:
   - Use `src/lib/scoring-engine.ts`.
   - Add synchronization `useEffect` for `presupuesto` when `presupuestoBase` changes asynchronously.
   - Fix "Margen Bruto" label to "Oferta sobre Presupuesto Base" (or add optional Cost input).
   - Prevent type coercion when adding `ponderacion` (`Number(c.ponderacion) || 0`).
4. In `src/pages/ReportView.tsx:94`, pass `criteriosEconomicos={reportData?.criterios_adjudicacion}` into `<EconomicSimulator />`.
5. In `src/lib/report-export.ts:83-89`, fix solvencia item serialization so `{texto, fuente}` objects unpack `item.texto` instead of rendering `[object Object]`. Also escape titles and HTML safely.
6. In `supabase/functions/generate-memory/index.ts`, adjust `max_tokens` from 2200 to 4000 (or tune prompt words) to prevent truncation of technical memories.
7. Run `npm test` or verify build.
8. Write a complete handoff report in `c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m3\handoff.md`.
9. Send a message to orchestrator upon completion.
