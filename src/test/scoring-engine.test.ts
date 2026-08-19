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

describe("Tier 1: Scoring Engine Pure Math Unit Tests", () => {
  describe("roundToCents & clamp helpers", () => {
    it("rounds numbers accurately to 2 decimal places", () => {
      expect(roundToCents(123.456)).toBe(123.46);
      expect(roundToCents(123.454)).toBe(123.45);
      expect(roundToCents(0)).toBe(0);
      expect(roundToCents(NaN)).toBe(0);
      expect(roundToCents(Infinity)).toBe(0);
      expect(roundToCents(-Infinity)).toBe(0);
      expect(roundToCents(1.005)).toBe(1.01); // Epsilon precision test
    });

    it("clamps values within defined boundaries", () => {
      expect(clamp(50, 0, 100)).toBe(50);
      expect(clamp(-10, 0, 100)).toBe(0);
      expect(clamp(150, 0, 100)).toBe(100);
      expect(clamp(NaN, 0, 100)).toBe(0);
      expect(clamp(0, 0, 100)).toBe(0);
      expect(clamp(100, 0, 100)).toBe(100);
    });
  });

  describe("calculateEconomicScore — Spanish LCSP Formulas", () => {
    const presupuesto = 100000;
    const maxPoints = 50;

    it("calculates linear scoring correctly", () => {
      // With 15% discount on 30% max discount: (15 / 30) * 50 = 25 pts
      const result = calculateEconomicScore(presupuesto, 15, maxPoints, "linear", 30);
      expect(result.score).toBe(25);
      expect(result.oferta).toBe(85000);
      expect(result.maxPoints).toBe(50);
      expect(result.bajaPercent).toBe(15);
      expect(result.rentabilidad).toBe(15);
      expect(result.formula).toBe("linear");
    });

    it("caps linear score at maxPoints when discount exceeds maxBaja", () => {
      const result = calculateEconomicScore(presupuesto, 35, maxPoints, "linear", 30);
      expect(result.score).toBe(50);
      expect(result.oferta).toBe(65000);
    });

    it("calculates proportional_to_best scoring correctly", () => {
      // 10% discount with 20% max baja: (10 / 20) * 50 = 25 pts
      const result = calculateEconomicScore(presupuesto, 10, maxPoints, "proportional_to_best", 20);
      expect(result.score).toBe(25);
      expect(result.oferta).toBe(90000);

      // Discount at or above max eligible discount gets full points
      const maxResult = calculateEconomicScore(presupuesto, 20, maxPoints, "proportional_to_best", 20);
      expect(maxResult.score).toBe(50);

      const beyondResult = calculateEconomicScore(presupuesto, 25, maxPoints, "proportional_to_best", 20);
      expect(beyondResult.score).toBe(50);
    });

    it("calculates asymptotic_threshold (umbral de saciedad) concave scoring", () => {
      // At 7.5% discount with 30% max baja (ratio 0.25): sqrt(0.25) * 50 = 0.5 * 50 = 25 pts
      const result = calculateEconomicScore(presupuesto, 7.5, maxPoints, "asymptotic_threshold", 30);
      expect(result.score).toBe(25);
      expect(result.oferta).toBe(92500);

      // At 30% discount (ratio 1.0): sqrt(1.0) * 50 = 50 pts
      const maxResult = calculateEconomicScore(presupuesto, 30, maxPoints, "asymptotic_threshold", 30);
      expect(maxResult.score).toBe(50);

      // Concave behavior: early discount gains points faster than later discount
      const res5 = calculateEconomicScore(presupuesto, 5, maxPoints, "asymptotic_threshold", 30);
      const res10 = calculateEconomicScore(presupuesto, 10, maxPoints, "asymptotic_threshold", 30);
      const gainFirst5 = res5.score; // ~20.41 pts
      const gainSecond5 = res10.score - res5.score; // ~28.87 - 20.41 = 8.46 pts
      expect(gainFirst5).toBeGreaterThan(gainSecond5);
    });

    it("handles zero and negative discount gracefully", () => {
      const zeroResult = calculateEconomicScore(presupuesto, 0, maxPoints, "linear");
      expect(zeroResult.score).toBe(0);
      expect(zeroResult.oferta).toBe(100000);

      const negResult = calculateEconomicScore(presupuesto, -5, maxPoints, "linear");
      expect(negResult.score).toBe(0);
      expect(negResult.oferta).toBe(100000);
    });

    it("handles 100% discount boundary", () => {
      const fullDiscount = calculateEconomicScore(presupuesto, 100, maxPoints, "linear", 30);
      expect(fullDiscount.score).toBe(50);
      expect(fullDiscount.oferta).toBe(0);
      expect(fullDiscount.rentabilidad).toBe(100);
    });

    it("handles division by zero and invalid budgets safely without crashing or returning NaN", () => {
      const zeroBudget = calculateEconomicScore(0, 10, maxPoints);
      expect(zeroBudget.score).toBe(0);
      expect(zeroBudget.oferta).toBe(0);
      expect(isNaN(zeroBudget.score)).toBe(false);

      const negBudget = calculateEconomicScore(-50000, 10, maxPoints);
      expect(negBudget.score).toBe(0);
      expect(negBudget.oferta).toBe(0);

      const zeroPoints = calculateEconomicScore(100000, 10, 0);
      expect(zeroPoints.score).toBe(0);
      expect(zeroPoints.maxPoints).toBe(0);

      const negPoints = calculateEconomicScore(100000, 10, -20);
      expect(negPoints.score).toBe(0);
      expect(negPoints.maxPoints).toBe(0);
    });

    it("strictly bounds all economic scores within [0, maxPoints]", () => {
      const low = calculateEconomicScore(50000, -100, 40);
      expect(low.score).toBeGreaterThanOrEqual(0);
      expect(low.score).toBeLessThanOrEqual(40);

      const high = calculateEconomicScore(50000, 200, 40);
      expect(high.score).toBeGreaterThanOrEqual(0);
      expect(high.score).toBeLessThanOrEqual(40);
    });
  });

  describe("normalizeScoring — Bounds & Mathematical Invariants", () => {
    it("sanitizes raw scores and bounds them to integers [0, 100]", () => {
      const raw = { iat: 78.4, ire: 22.8, pea: 81.2 };
      const normalized = normalizeScoring(raw);
      expect(normalized.iat).toBe(78);
      expect(normalized.ire).toBe(23);
      expect(normalized.pea).toBe(77); // 100 - 23 = 77
      expect(normalized.recomendacion).toBe("alta");
      expect(normalized.recomendacion_presentarse).toBe("alta");
    });

    it("handles undefined or missing scores gracefully with 0 defaults", () => {
      const normalized = normalizeScoring({});
      expect(normalized.iat).toBe(0);
      expect(normalized.ire).toBe(0);
      expect(normalized.pea).toBe(0);
      expect(normalized.recomendacion).toBe("no_recomendable");
    });

    it("enforces PEA <= 100 - IRE mathematical coherence", () => {
      const raw = { iat: 95, ire: 40, pea: 90 };
      const normalized = normalizeScoring(raw);
      expect(normalized.pea).toBeLessThanOrEqual(60);
      expect(normalized.pea).toBe(60);
      expect(normalized.recomendacion).toBe("media");
    });

    it("caps PEA <= 15 when IRE >= 80", () => {
      const raw = { iat: 90, ire: 82, pea: 75 };
      const normalized = normalizeScoring(raw);
      expect(normalized.pea).toBeLessThanOrEqual(15);
      expect(normalized.recomendacion).toBe("no_recomendable");
    });

    it("forces PEA = 0 when IRE >= 95", () => {
      const raw = { iat: 95, ire: 96, pea: 80 };
      const normalized = normalizeScoring(raw);
      expect(normalized.pea).toBe(0);
      expect(normalized.recomendacion).toBe("no_recomendable");
    });

    it("categorizes recommendations accurately according to PEA levels", () => {
      expect(normalizeScoring({ iat: 80, ire: 10, pea: 75 }).recomendacion).toBe("alta");
      expect(normalizeScoring({ iat: 80, ire: 40, pea: 55 }).recomendacion).toBe("media");
      expect(normalizeScoring({ iat: 80, ire: 65, pea: 30 }).recomendacion).toBe("baja");
      expect(normalizeScoring({ iat: 80, ire: 85, pea: 10 }).recomendacion).toBe("no_recomendable");
      expect(normalizeScoring({ iat: 80, ire: 100, pea: 100 }).recomendacion).toBe("no_recomendable");
    });
  });
});
