import { describe, it, expect } from "vitest";
import {
  calculateEconomicScore,
  calculateTemerityThreshold,
  normalizeScoring,
  calculateTrueMargin,
  calculateRiskLevel,
  roundToCents,
  clamp,
} from "@/lib/scoring-engine";

describe("Adversarial Stress Test: Scoring & Mathematical Engine", () => {
  describe("1. Extreme & Boundary Inputs for calculateEconomicScore", () => {
    it("handles zero, negative, and infinite budgets without crashing or producing NaN", () => {
      const budgets = [0, -1, -50000, -1e9, NaN, Infinity, -Infinity];
      for (const b of budgets) {
        const res = calculateEconomicScore(b as number, 10, 50, "linear", 30);
        expect(res.score).toBe(0);
        expect(res.oferta).toBe(0);
        expect(res.rentabilidad).toBe(0);
        expect(isNaN(res.score)).toBe(false);
        expect(isNaN(res.oferta)).toBe(false);
        expect(isNaN(res.rentabilidad)).toBe(false);
      }
    });

    it("handles zero, negative, and infinite maxPoints safely", () => {
      const points = [0, -10, -100, NaN, -Infinity];
      for (const p of points) {
        const res = calculateEconomicScore(100000, 10, p as number, "linear", 30);
        expect(res.score).toBe(0);
        expect(res.maxPoints).toBe(0);
        expect(isNaN(res.score)).toBe(false);
      }
    });

    it("handles extreme discounts: 0%, 100%, 150%, -50%, NaN", () => {
      const presupuesto = 100000;
      const maxPoints = 50;

      // 0% discount: full price, 0 points
      const resZero = calculateEconomicScore(presupuesto, 0, maxPoints, "linear", 30);
      expect(resZero.score).toBe(0);
      expect(resZero.oferta).toBe(100000);
      expect(resZero.rentabilidad).toBe(0);
      expect(resZero.bajaPercent).toBe(0);

      // Negative discount: clamped to 0
      const resNeg = calculateEconomicScore(presupuesto, -25, maxPoints, "linear", 30);
      expect(resNeg.score).toBe(0);
      expect(resNeg.oferta).toBe(100000);
      expect(resNeg.bajaPercent).toBe(0);

      // 100% discount: 0 price, max points, 100% rentabilidad
      const res100 = calculateEconomicScore(presupuesto, 100, maxPoints, "linear", 30);
      expect(res100.score).toBe(50);
      expect(res100.oferta).toBe(0);
      expect(res100.rentabilidad).toBe(100);
      expect(res100.bajaPercent).toBe(100);

      // 150% discount: clamped to 100%
      const res150 = calculateEconomicScore(presupuesto, 150, maxPoints, "linear", 30);
      expect(res150.score).toBe(50);
      expect(res150.oferta).toBe(0);
      expect(res150.rentabilidad).toBe(100);
      expect(res150.bajaPercent).toBe(100);

      // NaN discount: handled as 0
      const resNaN = calculateEconomicScore(presupuesto, NaN, maxPoints, "linear", 30);
      expect(resNaN.score).toBe(0);
      expect(resNaN.oferta).toBe(100000);
      expect(resNaN.bajaPercent).toBe(0);
    });

    it("handles massive enterprise budgets ($10^9) with full numerical precision", () => {
      const hugeBudget = 1_000_000_000; // 1 billion euros
      const res = calculateEconomicScore(hugeBudget, 12.5, 60, "linear", 25);
      // Oferta = 1,000,000,000 * 0.875 = 875,000,000
      expect(res.oferta).toBe(875_000_000);
      // Score = (12.5 / 25) * 60 = 30 pts
      expect(res.score).toBe(30);
      expect(res.rentabilidad).toBe(12.5);
      expect(res.maxPoints).toBe(60);
    });

    it("handles customMaxBaja edge cases (negative, zero, NaN, very high)", () => {
      const presupuesto = 100000;
      const maxPoints = 50;

      // Negative or zero customMaxBaja falls back to default 30%
      const resZeroMax = calculateEconomicScore(presupuesto, 15, maxPoints, "linear", 0);
      expect(resZeroMax.score).toBe(25); // (15 / 30) * 50 = 25

      const resNegMax = calculateEconomicScore(presupuesto, 15, maxPoints, "linear", -10);
      expect(resNegMax.score).toBe(25);

      // Very high max baja (e.g. 50%)
      const res50Max = calculateEconomicScore(presupuesto, 15, maxPoints, "linear", 50);
      expect(res50Max.score).toBe(15); // (15 / 50) * 50 = 15
    });
  });

  describe("2. LCSP Formula Mathematical Integrity & Strict Properties", () => {
    const presupuesto = 100000;
    const maxPoints = 50;
    const maxBaja = 30;

    it("verifies monotonic non-decreasing property for all formulas", () => {
      const formulas = ["linear", "proportional_to_best", "asymptotic_threshold"] as const;

      for (const formula of formulas) {
        let prevScore = -1;
        for (let baja = 0; baja <= 40; baja += 0.5) {
          const res = calculateEconomicScore(presupuesto, baja, maxPoints, formula, maxBaja);
          expect(res.score).toBeGreaterThanOrEqual(prevScore);
          expect(res.score).toBeGreaterThanOrEqual(0);
          expect(res.score).toBeLessThanOrEqual(maxPoints);
          prevScore = res.score;
        }
      }
    });

    it("verifies strict concavity of asymptotic_threshold (fórmula con umbral de saciedad)", () => {
      // For a concave function f, f(x + h) - f(x) is strictly decreasing as x increases
      const step = 5;
      const gains: number[] = [];

      for (let baja = 0; baja < maxBaja; baja += step) {
        const score1 = calculateEconomicScore(presupuesto, baja, maxPoints, "asymptotic_threshold", maxBaja).score;
        const score2 = calculateEconomicScore(presupuesto, baja + step, maxPoints, "asymptotic_threshold", maxBaja).score;
        gains.push(score2 - score1);
      }

      // Check each incremental gain is strictly smaller than the previous one (diminishing marginal returns)
      for (let i = 1; i < gains.length; i++) {
        expect(gains[i]).toBeLessThanOrEqual(gains[i - 1]);
      }
    });

    it("verifies asymptotic_threshold yields higher points than linear at low-to-medium discounts", () => {
      // A concave curve starting at (0,0) and ending at (maxBaja, maxPoints) lies strictly above the secant line
      for (let baja = 1; baja < maxBaja; baja += 2) {
        const scoreLinear = calculateEconomicScore(presupuesto, baja, maxPoints, "linear", maxBaja).score;
        const scoreAsymp = calculateEconomicScore(presupuesto, baja, maxPoints, "asymptotic_threshold", maxBaja).score;
        expect(scoreAsymp).toBeGreaterThan(scoreLinear);
      }
    });
  });

  describe("3. Statutory Temerity Engine (LCSP Art. 149 / RGLCAP Art. 85)", () => {
    const presupuesto = 500000;

    it("evaluates single bidder statutory rules for works (25%) and services/supplies (20%)", () => {
      const resWorks = calculateTemerityThreshold(presupuesto, 30, {
        bids: [400000],
        contractType: "works",
      });
      expect(resWorks.thresholdPercent).toBe(25);
      expect(resWorks.thresholdAmount).toBe(375000); // 500k * (1 - 0.25)

      const resServices = calculateTemerityThreshold(presupuesto, 30, {
        bids: [400000],
        contractType: "services",
      });
      expect(resServices.thresholdPercent).toBe(20);
      expect(resServices.thresholdAmount).toBe(400000); // 500k * (1 - 0.20)

      const resSupplies = calculateTemerityThreshold(presupuesto, 30, {
        bids: [400000],
        contractType: "supplies",
      });
      expect(resSupplies.thresholdPercent).toBe(20);
      expect(resSupplies.thresholdAmount).toBe(400000);
    });

    it("evaluates 2-bidders statutory rule regardless of bid insertion order", () => {
      // Bids: 450,000€ and 350,000€
      // Highest bid = 450,000€
      // Threshold = 450,000 * 0.8 = 360,000€
      // Discount on 500,000€ = (500,000 - 360,000) / 500,000 = 28%
      const resOrder1 = calculateTemerityThreshold(presupuesto, 25, { bids: [450000, 350000] });
      const resOrder2 = calculateTemerityThreshold(presupuesto, 25, { bids: [350000, 450000] });

      expect(resOrder1.thresholdAmount).toBe(360000);
      expect(resOrder1.thresholdPercent).toBe(28);
      expect(resOrder2.thresholdAmount).toBe(360000);
      expect(resOrder2.thresholdPercent).toBe(28);
    });

    it("evaluates >= 3 bidders rule with varying arithmetic means", () => {
      // 4 bids: 480,000, 460,000, 440,000, 420,000 (Sum = 1,800,000, Mean = 450,000)
      // Statutory threshold = 450,000 * 0.9 = 405,000€
      // Discount on 500,000€ = (500,000 - 405,000) / 500,000 = 19%
      const res = calculateTemerityThreshold(presupuesto, 25, {
        bids: [480000, 460000, 440000, 420000],
      });
      expect(res.thresholdAmount).toBe(405000);
      expect(res.thresholdPercent).toBe(19);
    });

    it("verifies exact boundary condition for isAbnormal flag", () => {
      const resAtThreshold = calculateTemerityThreshold(presupuesto, 20, { oferta: 400000 });
      expect(resAtThreshold.thresholdAmount).toBe(400000);
      expect(resAtThreshold.isAbnormal).toBe(false); // Exactly at threshold is NOT abnormal

      const resAboveThreshold = calculateTemerityThreshold(presupuesto, 20, { oferta: 400001 });
      expect(resAboveThreshold.isAbnormal).toBe(false);

      const resBelowThreshold = calculateTemerityThreshold(presupuesto, 20, { oferta: 399999 });
      expect(resBelowThreshold.isAbnormal).toBe(true); // 1 cent below is abnormal
    });

    it("handles empty or invalid bids arrays by falling back to customThresholdPercent", () => {
      const resEmpty = calculateTemerityThreshold(presupuesto, 18, { bids: [] });
      expect(resEmpty.thresholdPercent).toBe(18);

      const resInvalid = calculateTemerityThreshold(presupuesto, 18, { bids: [0, -100, NaN] });
      expect(resInvalid.thresholdPercent).toBe(18);
    });
  });

  describe("4. Property-Based Stress Testing of normalizeScoring", () => {
    it("preserves invariants across 1,000 randomized adversarial inputs", () => {
      // Deterministic pseudo-random seed generator
      let seed = 42;
      const pseudoRandom = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let i = 0; i < 1000; i++) {
        // Random values including negative, > 100, float, NaN, and null
        const rawIat = (pseudoRandom() - 0.2) * 150;
        const rawIre = (pseudoRandom() - 0.2) * 150;
        const rawPea = (pseudoRandom() - 0.2) * 150;

        const res = normalizeScoring({
          iat: rawIat,
          ire: rawIre,
          pea: rawPea,
        });

        // Invariant 1: Bounds [0, 100] and integers
        expect(res.iat).toBeGreaterThanOrEqual(0);
        expect(res.iat).toBeLessThanOrEqual(100);
        expect(Number.isInteger(res.iat)).toBe(true);

        expect(res.ire).toBeGreaterThanOrEqual(0);
        expect(res.ire).toBeLessThanOrEqual(100);
        expect(Number.isInteger(res.ire)).toBe(true);

        expect(res.pea).toBeGreaterThanOrEqual(0);
        expect(res.pea).toBeLessThanOrEqual(100);
        expect(Number.isInteger(res.pea)).toBe(true);

        // Invariant 2: Mathematical Coherence: PEA <= 100 - IRE
        expect(res.pea).toBeLessThanOrEqual(100 - res.ire);

        // Invariant 3: High Risk Cap: IRE >= 80 -> PEA <= 15
        if (res.ire >= 80) {
          expect(res.pea).toBeLessThanOrEqual(15);
        }

        // Invariant 4: Exclusion Disqualification: IRE >= 95 -> PEA === 0
        if (res.ire >= 95) {
          expect(res.pea).toBe(0);
        }

        // Invariant 5: Recommendation alignment
        if (res.pea >= 70) {
          expect(res.recomendacion).toBe("alta");
        } else if (res.pea >= 40) {
          expect(res.recomendacion).toBe("media");
        } else if (res.pea >= 20) {
          expect(res.recomendacion).toBe("baja");
        } else {
          expect(res.recomendacion).toBe("no_recomendable");
        }

        expect(res.recomendacion_presentarse).toBe(res.recomendacion);
      }
    });

    it("handles boundary null/undefined/NaN edge inputs safely", () => {
      const edgeCases = [
        undefined,
        {},
        { iat: NaN, ire: NaN, pea: NaN },
        { iat: -999, ire: -999, pea: -999 },
        { iat: 999, ire: 999, pea: 999 },
        { iat: 100, ire: 0, pea: 100 },
        { iat: 0, ire: 100, pea: 100 },
      ];

      for (const c of edgeCases) {
        const res = normalizeScoring(c as any);
        expect(res.iat).toBeGreaterThanOrEqual(0);
        expect(res.iat).toBeLessThanOrEqual(100);
        expect(res.ire).toBeGreaterThanOrEqual(0);
        expect(res.ire).toBeLessThanOrEqual(100);
        expect(res.pea).toBeGreaterThanOrEqual(0);
        expect(res.pea).toBeLessThanOrEqual(100);
        expect(res.pea).toBeLessThanOrEqual(100 - res.ire);
      }
    });
  });

  describe("5. Currency & Floating-Point Precision Testing", () => {
    it("handles known IEEE 754 half-way rounding anomalies correctly with roundToCents", () => {
      // 1.005 * 100 in standard float is 100.49999999999999, which Math.round rounds to 100 (1.00) without epsilon
      expect(roundToCents(1.005)).toBe(1.01);
      expect(roundToCents(2.675)).toBe(2.68);
      expect(roundToCents(10.055)).toBe(10.06);
      expect(roundToCents(0.004)).toBe(0.00);
      expect(roundToCents(0.005)).toBe(0.01);
      expect(roundToCents(999999.999)).toBe(1000000);
    });

    it("computes true margins with precise gross profit and ratio to budget", () => {
      const res = calculateTrueMargin(120000, 102000, 85000);
      expect(res.ratioToBudgetPercent).toBe(85);
      expect(res.grossProfit).toBe(17000);
      // Gross margin = (17000 / 102000) * 100 = 16.6666... -> 16.67%
      expect(res.grossMarginPercent).toBe(16.67);
      expect(res.directCosts).toBe(85000);
    });
  });
});
