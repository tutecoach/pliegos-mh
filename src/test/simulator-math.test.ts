import { describe, it, expect } from "vitest";
import {
  calculateTemerityThreshold,
  calculateTrueMargin,
  calculateRiskLevel,
} from "@/lib/scoring-engine";

describe("Tier 1: Simulator Math & Statutory Temerity (LCSP Art. 149 / RGLCAP Art. 85)", () => {
  const presupuesto = 200000;

  describe("Temerity Thresholds with Single Bidder & Contract Types", () => {
    it("uses custom percentage threshold when no options are provided", () => {
      const res = calculateTemerityThreshold(presupuesto, 25);
      expect(res.thresholdPercent).toBe(25);
      expect(res.thresholdAmount).toBe(150000);
      expect(res.isAbnormal).toBe(false);
      expect(res.maxAdmissibleDiscount).toBe(25);
    });

    it("applies 25% threshold for single bidder in works contracts (Obras)", () => {
      const resWorks = calculateTemerityThreshold(presupuesto, 25, {
        bids: [150000],
        contractType: "works",
      });
      expect(resWorks.thresholdPercent).toBe(25);
      expect(resWorks.thresholdAmount).toBe(150000);
    });

    it("applies 20% threshold for single bidder in services/supplies contracts (Servicios / Suministros)", () => {
      const resServices = calculateTemerityThreshold(presupuesto, 25, {
        bids: [160000],
        contractType: "services",
      });
      expect(resServices.thresholdPercent).toBe(20);
      expect(resServices.thresholdAmount).toBe(160000);

      const resSupplies = calculateTemerityThreshold(presupuesto, 25, {
        bids: [170000],
        contractType: "supplies",
      });
      expect(resSupplies.thresholdPercent).toBe(20);
      expect(resSupplies.thresholdAmount).toBe(160000);
    });
  });

  describe("Temerity Thresholds with 2 Bidders", () => {
    it("evaluates 2-bidders rule: 20 percentage points below the highest bid", () => {
      // Highest bid: 190.000€, Second bid: 150.000€
      // Threshold: 190.000 * 0.8 = 152.000€
      // Discount corresponding to 152.000€ on 200.000€ is (200.000 - 152.000) / 200.000 = 24%
      const res = calculateTemerityThreshold(presupuesto, 25, {
        bids: [150000, 190000],
      });
      expect(res.thresholdAmount).toBe(152000);
      expect(res.thresholdPercent).toBe(24);
    });
  });

  describe("Temerity Thresholds with 3 or More Bidders", () => {
    it("evaluates >= 3 bidders rule: 10% below the arithmetic mean (RGLCAP Art. 85.3)", () => {
      // 3 bids: 190.000, 180.000, 170.000 (Average = 180.000)
      // Statutory threshold: 180.000 * 0.9 = 162.000
      // Discount corresponding to 162000 on 200000 is 19%
      const res = calculateTemerityThreshold(presupuesto, 25, {
        bids: [190000, 180000, 170000],
      });
      expect(res.thresholdAmount).toBe(162000);
      expect(res.thresholdPercent).toBe(19);
    });

    it("evaluates 5 bidders scenario accurately", () => {
      // Bids: 180.000, 170.000, 160.000, 150.000, 140.000 (Sum = 800.000, Mean = 160.000)
      // Threshold = 160.000 * 0.9 = 144.000
      // Discount on 200.000 = (200.000 - 144.000) / 200.000 = 28%
      const res = calculateTemerityThreshold(presupuesto, 25, {
        bids: [180000, 170000, 160000, 150000, 140000],
      });
      expect(res.thresholdAmount).toBe(144000);
      expect(res.thresholdPercent).toBe(28);
    });
  });

  describe("Temerity Thresholds with Known Average Discount", () => {
    it("evaluates average discount + 10 percentage points rule", () => {
      // Average discount = 12% -> abnormal discount = 22%
      const res = calculateTemerityThreshold(presupuesto, 25, {
        averageDiscount: 12,
      });
      expect(res.thresholdPercent).toBe(22);
      expect(res.thresholdAmount).toBe(156000); // 200000 * (1 - 0.22)
    });
  });

  describe("Abnormal Offer Detection & Boundary Checks", () => {
    it("flags offer as abnormal when offer < thresholdAmount", () => {
      const resNormal = calculateTemerityThreshold(presupuesto, 25, { oferta: 160000 });
      expect(resNormal.isAbnormal).toBe(false);

      const resBorder = calculateTemerityThreshold(presupuesto, 25, { oferta: 150000 });
      expect(resBorder.isAbnormal).toBe(false); // Exactly at threshold is not strictly below

      const resAbnormal = calculateTemerityThreshold(presupuesto, 25, { oferta: 149999.99 });
      expect(resAbnormal.isAbnormal).toBe(true);
    });

    it("handles zero or negative budget safely without throwing or NaN", () => {
      const zeroBudget = calculateTemerityThreshold(0, 25);
      expect(zeroBudget.thresholdAmount).toBe(0);
      expect(zeroBudget.isAbnormal).toBe(false);

      const negBudget = calculateTemerityThreshold(-10000, 25);
      expect(negBudget.thresholdAmount).toBe(0);
      expect(negBudget.isAbnormal).toBe(false);
    });
  });

  describe("calculateTrueMargin — Ratio to Budget vs Gross Profit Margin", () => {
    it("calculates ratio to budget when direct costs are omitted", () => {
      const result = calculateTrueMargin(100000, 85000);
      expect(result.ratioToBudgetPercent).toBe(85);
      expect(result.grossMarginPercent).toBeNull();
      expect(result.grossProfit).toBeNull();
      expect(result.directCosts).toBeNull();
    });

    it("calculates accurate gross profit margin when direct costs are provided", () => {
      // Base Budget = 100.000€, Offer = 90.000€, Direct Costs = 72.000€
      // Ratio to Budget = 90%
      // Gross Profit = 90.000 - 72.000 = 18.000€
      // Gross Margin = (18.000 / 90.000) * 100 = 20.00%
      const result = calculateTrueMargin(100000, 90000, 72000);
      expect(result.ratioToBudgetPercent).toBe(90);
      expect(result.grossProfit).toBe(18000);
      expect(result.grossMarginPercent).toBe(20);
      expect(result.directCosts).toBe(72000);
    });

    it("handles loss-making bids where direct costs exceed the offer", () => {
      // Offer = 80.000€, Direct Costs = 90.000€
      // Gross Profit = -10.000€
      // Gross Margin = (-10.000 / 80.000) * 100 = -12.50%
      const result = calculateTrueMargin(100000, 80000, 90000);
      expect(result.grossProfit).toBe(-10000);
      expect(result.grossMarginPercent).toBe(-12.5);
    });

    it("handles zero budget and zero offer edge cases safely", () => {
      const zeroResult = calculateTrueMargin(0, 0);
      expect(zeroResult.ratioToBudgetPercent).toBe(0);
      expect(zeroResult.grossMarginPercent).toBeNull();

      const zeroOfferWithCosts = calculateTrueMargin(100000, 0, 5000);
      expect(zeroOfferWithCosts.grossMarginPercent).toBe(0);
      expect(zeroOfferWithCosts.grossProfit).toBe(-5000);
    });
  });

  describe("calculateRiskLevel", () => {
    it("correctly categorizes risk levels by discount thresholds", () => {
      expect(calculateRiskLevel(0, 25)).toBe("bajo");
      expect(calculateRiskLevel(5, 25)).toBe("bajo");
      expect(calculateRiskLevel(7.9, 25)).toBe("bajo");
      expect(calculateRiskLevel(8, 25)).toBe("medio");
      expect(calculateRiskLevel(14.9, 25)).toBe("medio");
      expect(calculateRiskLevel(15, 25)).toBe("alto");
      expect(calculateRiskLevel(24.9, 25)).toBe("alto");
      expect(calculateRiskLevel(25, 25)).toBe("critico");
      expect(calculateRiskLevel(30, 25)).toBe("critico");
    });

    it("respects custom temerity threshold when classifying critical risk", () => {
      // When pliego threshold is 18%, a 19% discount is critical
      expect(calculateRiskLevel(19, 18)).toBe("critico");
    });
  });
});
