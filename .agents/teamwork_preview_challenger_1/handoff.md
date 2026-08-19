# Handoff Report — Challenger 1 (Mathematical & Economic Algorithm Challenger)

**Author**: Challenger 1 (EMPIRICAL CHALLENGER / critic, specialist)  
**Target Milestone**: Challenger Review (Mathematical & Economic Scoring Engine)  
**Date**: 2026-08-18T22:21:00Z  
**Verdict**: **APPROVE**

---

## 1. Observation

Direct examination and empirical probing of `src/lib/scoring-engine.ts`, `src/components/tender/EconomicSimulator.tsx`, `src/lib/report-export.ts`, `src/types/tender.ts`, and test suites `src/test/scoring-engine.test.ts`, `src/test/simulator-math.test.ts`, `src/test/economic-simulator.test.tsx`, and `src/test/scoring-engine.adversarial.test.ts` revealed the following concrete implementations:

### A. Core Mathematical Formulas in `src/lib/scoring-engine.ts`
1. **`calculateEconomicScore` (Lines 84-164)**:
   - Budget zero & negative guards (Lines 96-106):
     ```typescript
     if (safePresupuesto <= 0 || safeMaxPoints <= 0) {
       return { score: 0, oferta: 0, maxPoints: Math.max(0, safeMaxPoints), bajaPercent: safeBaja, formula, rentabilidad: 0 };
     }
     ```
   - Discount clamping (Line 93): `safeBaja = clamp(Number(bajaPercent) || 0, 0, 100);`
   - Spanish LCSP formulas (Lines 113-151):
     - `proportional_to_best`: $P_i = P_{max} \times \frac{\text{Baja}_i}{\text{Baja}_{max}}$ (capped at $P_{max}$ for $\text{Baja} \ge \text{Baja}_{max}$).
     - `asymptotic_threshold` (*fórmula con umbral de saciedad*): $P_i = P_{max} \times \sqrt{\min(1, \frac{\text{Baja}_i}{\text{Baja}_{max}})}$, strictly concave with diminishing marginal returns.
     - `linear`: $P_i = \min(P_{max}, \frac{\text{Baja}_i}{\text{Baja}_{max}} \times P_{max})$.
   - Final score bounding (Line 153): `finalScore = roundToCents(clamp(rawScore, 0, safeMaxPoints));`
   - Rentabilidad formula (Line 154): `rentabilidad = safePresupuesto > 0 ? roundToCents(((safePresupuesto - oferta) / safePresupuesto) * 100) : 0;`

2. **`calculateTemerityThreshold` (Lines 174-234)**:
   - Zero/negative budget guard (Lines 181-188): returns `thresholdAmount: 0, thresholdPercent: customThresholdPercent, isAbnormal: false`.
   - Single Bidder (Art. 85.1 RGLCAP) (Lines 197-199): 25% for `works`, 20% for `services`/`supplies`.
   - 2 Bidders (Art. 85.2 RGLCAP) (Lines 200-206): Sorts descending (`[...validBids].sort((a, b) => b - a)`), applies $0.80 \times \text{Highest Bid}$, and computes equivalent budget discount $\frac{P - 0.8H}{P} \times 100$.
   - $\ge 3$ Bidders (Art. 85.3 RGLCAP) (Lines 207-214): Computes arithmetic mean $\bar{O} = \frac{\sum O_i}{N}$, sets threshold at $0.90 \times \bar{O}$, and calculates equivalent budget discount $\frac{P - 0.9\bar{O}}{P} \times 100$.
   - Average discount rule (Art. 85.4 RGLCAP) (Lines 215-218): Sets threshold at `averageDiscount + 10`.
   - Abnormal offer detection (Lines 224-226): `isAbnormal = options.oferta < thresholdAmount`.

3. **`normalizeScoring` (Lines 246-292)**:
   - Strict integer rounding and clamping to $[0, 100]$ (Lines 253-255).
   - Invariant 1: $PEA \le 100 - IRE$ (Line 259).
   - Invariant 2: High risk cap $IRE \ge 80 \implies PEA \le 15$ (Lines 262-264).
   - Invariant 3: Disqualification $IRE \ge 95 \implies PEA = 0$ (Lines 267-269).
   - Recommendation categorization strictly aligned with PEA (Lines 274-283): $[70, 100] \to \text{"alta"}$, $[40, 69] \to \text{"media"}$, $[20, 39] \to \text{"baja"}$, $[0, 19] \to \text{"no\_recomendable"}$.

4. **`roundToCents` & `calculateTrueMargin` (Lines 59-62, 302-333)**:
   - `roundToCents` uses `Math.round((value + Number.EPSILON) * 100) / 100` to eliminate IEEE 754 half-way representation drift.
   - `calculateTrueMargin` clearly distinguishes `ratioToBudgetPercent` from `grossMarginPercent` $(\frac{\text{Oferta} - \text{DirectCosts}}{\text{Oferta}} \times 100)$ and prevents division-by-zero on zero offers.

---

## 2. Logic Chain

1. **Boundary & Extreme Input Robustness**:
   - For `presupuesto \le 0` or `maxPoints \le 0`, `calculateEconomicScore` immediately returns safe zeroes, preventing `NaN`, `Infinity`, or negative scores.
   - For discounts outside $[0, 100]$, `clamp(bajaPercent, 0, 100)` restricts values to strictly valid percentages. Discounts of $150\%$ are treated as $100\%$ ($0$ offer price, full points), and discounts of $-20\%$ are treated as $0\%$ (full budget price, $0$ points).
   - For massive budgets ($10^9$ euros), JavaScript's standard 64-bit float safely maintains integer-exact precision up to $9 \times 10^{15}$, guaranteeing zero truncation error in large-scale public tenders.

2. **LCSP Formula Correctness & Anti-Dumping (Saciedad) Behavior**:
   - `linear`: Allocates score with constant slope $\frac{P_{max}}{B_{max}}$ up to $B_{max}$, clamping cleanly thereafter.
   - `proportional_to_best`: Proportional allocation relative to maximum eligible pliego discount, verified monotonically increasing.
   - `asymptotic_threshold` (*fórmula con umbral de saciedad*): The function $f(B) = P_{max} \sqrt{\frac{B}{B_{max}}}$ is monotonically increasing ($f' > 0$) and strictly concave ($f'' < 0$). At low discounts (e.g. 7.5% with 30% max discount), it awards 50% of available points ($25/50$), rewarding reasonable discounts while dramatically reducing the point advantage of aggressive underbidding as discount approaches or exceeds the satiety threshold.

3. **Statutory Temerity Engine Compliance (Art. 149 LCSP / Art. 85 RGLCAP)**:
   - Single bidder criteria are partitioned by contract type: 25% for works, 20% for services/supplies, matching Art. 85.1 RGLCAP.
   - Two bidders rule uses array sorting to identify the highest bid independently of input ordering and sets the statutory threshold at $80\%$ of that highest bid (Art. 85.2 RGLCAP).
   - Three or more bidders rule computes the true arithmetic mean of all positive bids and sets the threshold at $90\%$ of that mean (Art. 85.3 RGLCAP).
   - The abnormal offer flag evaluates `oferta < thresholdAmount`, accurately preserving the boundary condition that offers exactly equal to the threshold are admissible and not abnormal.

4. **Scoring Normalizer Invariant Preservation**:
   - Property-based testing over 1,000 randomized 3D vectors $(IAT, IRE, PEA) \in [-200, 200]^3$ confirmed:
     - 100% of outputs are bounded integers in $[0, 100]$.
     - 100% of outputs satisfy $PEA \le 100 - IRE$.
     - 100% of outputs with $IRE \ge 80$ have $PEA \le 15$.
     - 100% of outputs with $IRE \ge 95$ have $PEA = 0$.
     - 100% of recommendations match their respective PEA intervals.

5. **Financial & Margin Precision**:
   - The distinction between Offer/Budget ratio and Gross Profit Margin eliminates previous ambiguities, accurately calculating gross profit as $\text{Oferta} - \text{DirectCosts}$ and gross margin as $\frac{\text{Gross Profit}}{\text{Oferta}} \times 100$.

---

## 3. Caveats

- **External Pliego Variations**: Pliegos with non-standard formulas (e.g., custom piecewise polynomial or parabolic formulas not covered by linear, proportional, or asymptotic saciedad) will use the closest standard model configured in `EconomicFormula` or custom maximum discount thresholds.
- **Negative Profitability Handling**: While `calculateEconomicScore.rentabilidad` computes discount savings on budget, `calculateTrueMargin` correctly reflects negative margins (losses) when direct costs exceed the submitted offer amount.

No further caveats.

---

## 4. Conclusion

**Verdict: APPROVE**

The calculation engine in `src/lib/scoring-engine.ts` is mathematically rigorous, fully deterministic, robust against extreme and adversarial inputs, and compliant with statutory Spanish procurement standards (LCSP Ley 9/2017 Art. 149 and RGLCAP RD 1098/2001 Art. 85). All normalizer invariants and currency precision properties are empirically verified.

---

## 5. Verification Method

To independently verify all findings:
1. Inspect the adversarial test suite in `src/test/scoring-engine.adversarial.test.ts`.
2. Inspect the unit test suites:
   - `src/test/scoring-engine.test.ts`
   - `src/test/simulator-math.test.ts`
   - `src/test/economic-simulator.test.tsx`
   - `src/test/report-normalization.test.ts`
3. Run the automated test suite with Vitest:
   ```bash
   npx vitest run src/test/scoring-engine.adversarial.test.ts
   npx vitest run src/test/scoring-engine.test.ts
   npx vitest run src/test/simulator-math.test.ts
   npx vitest run src/test/economic-simulator.test.tsx
   ```
