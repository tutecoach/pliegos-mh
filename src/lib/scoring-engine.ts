/**
 * scoring-engine.ts — Pure Mathematical & Scoring Calculation Engine
 *
 * Implements Spanish Public Procurement (LCSP - Ley 9/2017) price evaluation formulas,
 * statutory abnormal/temerity thresholds (LCSP Art. 149 / RGLCAP Art. 85),
 * tender scoring index normalizers (IAT, IRE, PEA), and true profitability margins.
 *
 * Pure functional module: zero UI/DOM dependencies, fully deterministic.
 */

export type EconomicFormula = "linear" | "proportional_to_best" | "asymptotic_threshold";

export type TenderRecommendation = "alta" | "media" | "baja" | "no_recomendable";

export type RiskLevel = "bajo" | "medio" | "alto" | "critico";

export interface EconomicScoreResult {
  score: number;
  oferta: number;
  maxPoints: number;
  bajaPercent: number;
  formula: EconomicFormula;
  rentabilidad: number;
}

export interface TemerityOptions {
  numBidders?: number;
  contractType?: "works" | "services" | "supplies";
  bids?: number[];
  averageDiscount?: number;
  oferta?: number;
}

export interface TemerityResult {
  thresholdAmount: number;
  thresholdPercent: number;
  isAbnormal: boolean;
  maxAdmissibleDiscount: number;
}

export interface NormalizedScoring {
  iat: number;
  ire: number;
  pea: number;
  recomendacion: TenderRecommendation;
  recomendacion_presentarse: TenderRecommendation;
}

export interface TrueMarginResult {
  ratioToBudgetPercent: number;
  grossMarginPercent: number | null;
  grossProfit: number | null;
  directCosts: number | null;
}

/**
 * Rounds a monetary or score float to 2 decimal places with currency precision.
 */
export function roundToCents(value: number): number {
  if (isNaN(value) || !isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Clamps a number between a minimum and maximum boundary.
 */
export function clamp(value: number, min: number, max: number): number {
  if (isNaN(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Calculates the economic score of an offer according to various Spanish LCSP formulas.
 *
 * @param presupuesto Base tender budget without taxes (Presupuesto Base de Licitación).
 * @param bajaPercent Percentage discount offered (0 to 100).
 * @param maxPoints Maximum points allocated to the price/economic criterion in the pliego.
 * @param formula Formula type:
 *   - 'linear': Direct linear progression up to max discount.
 *   - 'proportional_to_best': Standard LCSP proportional allocation relative to the maximum eligible discount.
 *   - 'asymptotic_threshold': Satiety threshold formula (fórmula con umbral de saciedad) with concave returns.
 * @param customMaxBaja Maximum eligible discount benchmark (default 30%).
 */
export function calculateEconomicScore(
  presupuesto: number,
  bajaPercent: number,
  maxPoints: number,
  formula: EconomicFormula = "linear",
  customMaxBaja: number = 30
): EconomicScoreResult {
  const safePresupuesto = Number(presupuesto) || 0;
  const safeMaxPoints = Number(maxPoints) || 0;
  const safeBaja = clamp(Number(bajaPercent) || 0, 0, 100);
  const safeMaxBaja = customMaxBaja > 0 ? customMaxBaja : 30;

  // Division by zero & non-positive guards
  if (safePresupuesto <= 0 || safeMaxPoints <= 0) {
    return {
      score: 0,
      oferta: 0,
      maxPoints: Math.max(0, safeMaxPoints),
      bajaPercent: safeBaja,
      formula,
      rentabilidad: 0,
    };
  }

  // Oferta = Presupuesto * (1 - baja / 100)
  const oferta = roundToCents(safePresupuesto * (1 - safeBaja / 100));

  let rawScore = 0;

  switch (formula) {
    case "proportional_to_best": {
      // P_i = P_max * (Baja_i / Baja_max)
      // Clamped if baja >= maxBaja
      if (safeBaja <= 0) {
        rawScore = 0;
      } else if (safeBaja >= safeMaxBaja) {
        rawScore = safeMaxPoints;
      } else {
        rawScore = safeMaxPoints * (safeBaja / safeMaxBaja);
      }
      break;
    }

    case "asymptotic_threshold": {
      // Concave satiety curve: P_i = P_max * sqrt(min(1, Baja_i / Baja_umbral))
      // Provides rapid point gains at initial discounts and diminishing returns near satiety threshold
      if (safeBaja <= 0) {
        rawScore = 0;
      } else if (safeBaja >= safeMaxBaja) {
        rawScore = safeMaxPoints;
      } else {
        const ratio = clamp(safeBaja / safeMaxBaja, 0, 1);
        rawScore = safeMaxPoints * Math.sqrt(ratio);
      }
      break;
    }

    case "linear":
    default: {
      // P_i = min(P_max, (Baja / MaxBaja) * P_max)
      if (safeBaja <= 0) {
        rawScore = 0;
      } else {
        rawScore = Math.min(safeMaxPoints, (safeBaja / safeMaxBaja) * safeMaxPoints);
      }
      break;
    }
  }

  const finalScore = roundToCents(clamp(rawScore, 0, safeMaxPoints));
  const rentabilidad = safePresupuesto > 0 ? roundToCents(((safePresupuesto - oferta) / safePresupuesto) * 100) : 0;

  return {
    score: finalScore,
    oferta,
    maxPoints: safeMaxPoints,
    bajaPercent: safeBaja,
    formula,
    rentabilidad,
  };
}

/**
 * Calculates the statutory or customized abnormal tender / temerity threshold
 * based on Spanish LCSP (Art. 149) and RGLCAP (Art. 85).
 *
 * @param presupuesto Base budget amount.
 * @param customThresholdPercent Default or pliego-specific threshold percentage (e.g. 25%).
 * @param options Multi-bidder parameters or specific offer for direct abnormal check.
 */
export function calculateTemerityThreshold(
  presupuesto: number,
  customThresholdPercent: number = 25,
  options?: TemerityOptions
): TemerityResult {
  const safePresupuesto = Number(presupuesto) || 0;

  if (safePresupuesto <= 0) {
    return {
      thresholdAmount: 0,
      thresholdPercent: customThresholdPercent,
      isAbnormal: false,
      maxAdmissibleDiscount: customThresholdPercent,
    };
  }

  let effectiveThresholdPercent = customThresholdPercent;

  // LCSP Art. 149 / RGLCAP Art. 85 statutory rules when bids or bidder counts are provided
  if (options?.bids && options.bids.length > 0) {
    const validBids = options.bids.filter((b) => Number(b) > 0);
    const count = validBids.length;

    if (count === 1) {
      // 1 bidder: abnormal if discount > 25% (works) or > 20% (services/supplies)
      effectiveThresholdPercent = options.contractType === "services" || options.contractType === "supplies" ? 20 : 25;
    } else if (count === 2) {
      // 2 bidders: second bid abnormal if > 20 percentage points below first bid
      const sortedBids = [...validBids].sort((a, b) => b - a); // highest price to lowest
      const highestBid = sortedBids[0];
      const secondBidThreshold = highestBid * 0.8;
      const discountOfThreshold = ((safePresupuesto - secondBidThreshold) / safePresupuesto) * 100;
      effectiveThresholdPercent = roundToCents(discountOfThreshold);
    } else if (count >= 3) {
      // >= 3 bidders: abnormal if > 10 percentage points below the arithmetic mean
      const sumBids = validBids.reduce((acc, v) => acc + v, 0);
      const meanBid = sumBids / count;
      const thresholdAmount = meanBid * 0.9; // 10% lower than average price
      const discountOfThreshold = ((safePresupuesto - thresholdAmount) / safePresupuesto) * 100;
      effectiveThresholdPercent = roundToCents(discountOfThreshold);
    }
  } else if (options?.averageDiscount !== undefined) {
    // If average discount is known: abnormal if discount > averageDiscount + 10%
    effectiveThresholdPercent = roundToCents(options.averageDiscount + 10);
  }

  effectiveThresholdPercent = clamp(effectiveThresholdPercent, 0, 100);
  const thresholdAmount = roundToCents(safePresupuesto * (1 - effectiveThresholdPercent / 100));

  let isAbnormal = false;
  if (options?.oferta !== undefined) {
    isAbnormal = options.oferta < thresholdAmount;
  }

  return {
    thresholdAmount,
    thresholdPercent: effectiveThresholdPercent,
    isAbnormal,
    maxAdmissibleDiscount: effectiveThresholdPercent,
  };
}

/**
 * Normalizes tender scoring indices (IAT, IRE, PEA), strictly bounding them to [0, 100] integers
 * and enforcing mathematical coherence:
 * - Bounds all values to [0, 100]
 * - Replaces NaN / null / undefined with 0
 * - Enforces PEA <= (100 - IRE)
 * - If IRE >= 80, PEA cannot exceed 15
 * - If IRE >= 95 or IRE == 100, PEA must be 0
 * - Derives or aligns recommendation ('alta', 'media', 'baja', 'no_recomendable')
 */
export function normalizeScoring(raw?: {
  iat?: number;
  ire?: number;
  pea?: number;
  recomendacion?: string;
  recomendacion_presentarse?: string;
}): NormalizedScoring {
  const iatClean = Math.round(clamp(Number(raw?.iat) || 0, 0, 100));
  const ireClean = Math.round(clamp(Number(raw?.ire) || 0, 0, 100));
  const initialPea = Math.round(clamp(Number(raw?.pea) || 0, 0, 100));

  // Enforce mathematical coherence:
  // 1. Base ceiling: PEA cannot exceed 100 - IRE
  let peaCoherent = Math.min(initialPea, 100 - ireClean);

  // 2. High risk threshold: if IRE >= 80, PEA capped at 15
  if (ireClean >= 80) {
    peaCoherent = Math.min(peaCoherent, 15);
  }

  // 3. Disqualification threshold: if IRE >= 95, PEA is strictly 0
  if (ireClean >= 95) {
    peaCoherent = 0;
  }

  peaCoherent = Math.max(0, Math.min(100, peaCoherent));

  // Determine recommendation from coherent PEA
  let recomendacion: TenderRecommendation;
  if (peaCoherent >= 70) {
    recomendacion = "alta";
  } else if (peaCoherent >= 40) {
    recomendacion = "media";
  } else if (peaCoherent >= 20) {
    recomendacion = "baja";
  } else {
    recomendacion = "no_recomendable";
  }

  return {
    iat: iatClean,
    ire: ireClean,
    pea: peaCoherent,
    recomendacion,
    recomendacion_presentarse: recomendacion,
  };
}

/**
 * Accurately calculates financial indicators distinguishing Offer-to-Budget ratio
 * from true Gross Profit Margin based on direct costs.
 *
 * @param presupuesto Tender base budget (Presupuesto base).
 * @param oferta Submitted offer amount.
 * @param directCosts Optional direct execution costs.
 */
export function calculateTrueMargin(
  presupuesto: number,
  oferta: number,
  directCosts?: number
): TrueMarginResult {
  const safePresupuesto = Number(presupuesto) || 0;
  const safeOferta = Number(oferta) || 0;

  const ratioToBudgetPercent =
    safePresupuesto > 0 ? roundToCents((safeOferta / safePresupuesto) * 100) : 0;

  if (directCosts !== undefined && directCosts !== null && !isNaN(Number(directCosts))) {
    const safeCosts = Number(directCosts);
    const grossProfit = roundToCents(safeOferta - safeCosts);
    const grossMarginPercent =
      safeOferta > 0 ? roundToCents(((safeOferta - safeCosts) / safeOferta) * 100) : 0;

    return {
      ratioToBudgetPercent,
      grossMarginPercent,
      grossProfit,
      directCosts: safeCosts,
    };
  }

  return {
    ratioToBudgetPercent,
    grossMarginPercent: null,
    grossProfit: null,
    directCosts: null,
  };
}

/**
 * Evaluates the risk category of a given discount percentage.
 */
export function calculateRiskLevel(
  bajaPercent: number,
  temerityThresholdPercent: number = 25
): RiskLevel {
  const safeBaja = Number(bajaPercent) || 0;
  if (safeBaja >= temerityThresholdPercent || safeBaja >= 25) return "critico";
  if (safeBaja >= 15) return "alto";
  if (safeBaja >= 8) return "medio";
  return "bajo";
}
