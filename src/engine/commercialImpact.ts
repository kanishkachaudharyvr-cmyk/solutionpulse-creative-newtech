export interface CommercialImpactInputs {
  eligibleAccounts: number;
  oppsPerAccount: number;
  acceptanceRatePct: number;
  quoteConversionRatePct: number;
  winRateOnQuotedPct: number;
  avgOneTimeOrderValueInr: number;
  oneTimeGrossMarginPct: number;
  recurringAttachRatePct: number;
  avgAnnualArrInr: number;
  recurringGrossMarginPct: number;
  incrementalAttributionPct: number; // % of won value strictly incremental vs control
  pilotImplementationCostInr: number;
  monthlyOperatingCostInr: number;
  salespersonCount: number;
  hoursSavedPerRepPerWeek: number;
}

export interface CommercialImpactResult {
  scenarioLabel: 'Conservative' | 'Base' | 'Optimistic' | 'Custom';
  expectedOpportunities: number;
  expectedAccepted: number;
  expectedQuoted: number;
  expectedConvertedWon: number;
  incrementalOneTimeRevenueInr: number;
  incrementalAnnualizedArrInr: number;
  sixMonthRecognizedArrInr: number; // ~50% mid-pilot recognition to avoid overstating 6-month P&L
  totalSixMonthRecognizedRevenueInr: number;
  incrementalGrossProfitInr: number;
  totalSixMonthCostsInr: number;
  netContributionAfterCostsInr: number;
  illustrativeRoiPct: number;
  revenuePerSalespersonInr: number;
  grossProfitPerSalespersonInr: number;
  hoursSavedSixMonths: number;
  breakEvenMonths: number | null;
}

export const COMMERCIAL_SCENARIO_PRESETS: Record<
  'Conservative' | 'Base' | 'Optimistic',
  CommercialImpactInputs
> = {
  Conservative: {
    eligibleAccounts: 1500,
    oppsPerAccount: 1.4,
    acceptanceRatePct: 38,
    quoteConversionRatePct: 45,
    winRateOnQuotedPct: 24,
    avgOneTimeOrderValueInr: 280000,
    oneTimeGrossMarginPct: 16.5,
    recurringAttachRatePct: 32,
    avgAnnualArrInr: 120000,
    recurringGrossMarginPct: 36,
    incrementalAttributionPct: 55,
    pilotImplementationCostInr: 1800000,
    monthlyOperatingCostInr: 220000,
    salespersonCount: 30,
    hoursSavedPerRepPerWeek: 2.5,
  },
  Base: {
    eligibleAccounts: 1500,
    oppsPerAccount: 1.6,
    acceptanceRatePct: 48,
    quoteConversionRatePct: 55,
    winRateOnQuotedPct: 30,
    avgOneTimeOrderValueInr: 320000,
    oneTimeGrossMarginPct: 18.0,
    recurringAttachRatePct: 42,
    avgAnnualArrInr: 145000,
    recurringGrossMarginPct: 38,
    incrementalAttributionPct: 65,
    pilotImplementationCostInr: 1800000,
    monthlyOperatingCostInr: 220000,
    salespersonCount: 30,
    hoursSavedPerRepPerWeek: 3.5,
  },
  Optimistic: {
    eligibleAccounts: 1500,
    oppsPerAccount: 1.8,
    acceptanceRatePct: 58,
    quoteConversionRatePct: 62,
    winRateOnQuotedPct: 35,
    avgOneTimeOrderValueInr: 360000,
    oneTimeGrossMarginPct: 19.0,
    recurringAttachRatePct: 52,
    avgAnnualArrInr: 165000,
    recurringGrossMarginPct: 40,
    incrementalAttributionPct: 75,
    pilotImplementationCostInr: 1800000,
    monthlyOperatingCostInr: 220000,
    salespersonCount: 30,
    hoursSavedPerRepPerWeek: 4.5,
  },
};

/**
 * Pure commercial impact model.
 * Prevents double counting hardware & recurring revenue and separates annualized ARR
 * from 6-month prorated recurring revenue recognized during the pilot.
 */
export function computeCommercialImpact(
  inputs: CommercialImpactInputs,
  scenarioLabel: CommercialImpactResult['scenarioLabel'] = 'Custom',
): CommercialImpactResult {
  const expectedOpportunities = Math.round(inputs.eligibleAccounts * inputs.oppsPerAccount);
  const expectedAccepted = Math.round(
    expectedOpportunities * (inputs.acceptanceRatePct / 100),
  );
  const expectedQuoted = Math.round(
    expectedAccepted * (inputs.quoteConversionRatePct / 100),
  );
  const expectedConvertedWon = Math.round(
    expectedQuoted * (inputs.winRateOnQuotedPct / 100),
  );

  const attrFactor = inputs.incrementalAttributionPct / 100;

  // One-time hardware/software incremental revenue (no recurring included)
  const incrementalOneTimeRevenueInr = Math.round(
    expectedConvertedWon * inputs.avgOneTimeOrderValueInr * attrFactor,
  );

  // Annualized recurring ARR from attached service/AMC contracts
  const attachedDeals = expectedConvertedWon * (inputs.recurringAttachRatePct / 100);
  const incrementalAnnualizedArrInr = Math.round(
    attachedDeals * inputs.avgAnnualArrInr * attrFactor,
  );

  // 6-month pilot recognition assumes uniform closing across months 1..6 (~50% earned in-period)
  const sixMonthRecognizedArrInr = Math.round(incrementalAnnualizedArrInr * 0.5);

  const totalSixMonthRecognizedRevenueInr =
    incrementalOneTimeRevenueInr + sixMonthRecognizedArrInr;

  const oneTimeGrossProfit =
    incrementalOneTimeRevenueInr * (inputs.oneTimeGrossMarginPct / 100);
  const recurringGrossProfitSixMonths =
    sixMonthRecognizedArrInr * (inputs.recurringGrossMarginPct / 100);
  const incrementalGrossProfitInr = Math.round(
    oneTimeGrossProfit + recurringGrossProfitSixMonths,
  );

  const totalSixMonthCostsInr =
    inputs.pilotImplementationCostInr + inputs.monthlyOperatingCostInr * 6;

  const netContributionAfterCostsInr =
    incrementalGrossProfitInr - totalSixMonthCostsInr;

  const illustrativeRoiPct =
    totalSixMonthCostsInr > 0
      ? Number(((netContributionAfterCostsInr / totalSixMonthCostsInr) * 100).toFixed(1))
      : 0;

  const reps = Math.max(1, inputs.salespersonCount);
  const revenuePerSalespersonInr = Math.round(
    totalSixMonthRecognizedRevenueInr / reps,
  );
  const grossProfitPerSalespersonInr = Math.round(incrementalGrossProfitInr / reps);
  const hoursSavedSixMonths = Math.round(
    reps * inputs.hoursSavedPerRepPerWeek * 26,
  );

  const monthlyGrossProfit = incrementalGrossProfitInr / 6;
  const monthlyNet = monthlyGrossProfit - inputs.monthlyOperatingCostInr;
  const breakEvenMonths =
    monthlyNet > 0
      ? Number((inputs.pilotImplementationCostInr / monthlyNet).toFixed(1))
      : null;

  return {
    scenarioLabel,
    expectedOpportunities,
    expectedAccepted,
    expectedQuoted,
    expectedConvertedWon,
    incrementalOneTimeRevenueInr,
    incrementalAnnualizedArrInr,
    sixMonthRecognizedArrInr,
    totalSixMonthRecognizedRevenueInr,
    incrementalGrossProfitInr,
    totalSixMonthCostsInr,
    netContributionAfterCostsInr,
    illustrativeRoiPct,
    revenuePerSalespersonInr,
    grossProfitPerSalespersonInr,
    hoursSavedSixMonths,
    breakEvenMonths,
  };
}
