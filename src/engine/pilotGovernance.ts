export interface PilotMetricsInput {
  crossSellLiftPct: number;
  solutionAttachLiftPp: number;
  netNewArrLiftPct: number;
  repAdoptionPct: number;
  slaCompliancePct: number;
  dataCompletenessPct: number;
  incrementalGrossProfitInr: number;
  grossMarginDeltaPp: number;
  headcountIncreasePct: number;
}

export interface PilotGateCheck {
  id: string;
  metric: string;
  proposedTarget: string;
  observedValue: string;
  passed: boolean;
  criticalFailure: boolean;
}

export interface PilotDecisionEvaluation {
  decision: 'SCALE' | 'ITERATE' | 'STOP_OR_REDESIGN';
  summary: string;
  gates: PilotGateCheck[];
}

export const DEFAULT_SIMULATED_PILOT_METRICS: PilotMetricsInput = {
  crossSellLiftPct: 16.4,
  solutionAttachLiftPp: 11.2,
  netNewArrLiftPct: 17.8,
  repAdoptionPct: 84,
  slaCompliancePct: 96,
  dataCompletenessPct: 95.5,
  incrementalGrossProfitInr: 18400000,
  grossMarginDeltaPp: 1.4,
  headcountIncreasePct: 0,
};

/**
 * Evaluates 6-month pilot metrics against proposed company-approval thresholds
 * to recommend SCALE, ITERATE, or STOP_OR_REDESIGN.
 */
export function evaluatePilotDecision(
  m: PilotMetricsInput,
): PilotDecisionEvaluation {
  const gates: PilotGateCheck[] = [
    {
      id: 'PG-XSELL',
      metric: 'Cross-Sell Revenue / Account Lift',
      proposedTarget: '≥ +15.0%',
      observedValue: `${m.crossSellLiftPct >= 0 ? '+' : ''}${m.crossSellLiftPct.toFixed(1)}%`,
      passed: m.crossSellLiftPct >= 15,
      criticalFailure: m.crossSellLiftPct < 5,
    },
    {
      id: 'PG-ATTACH',
      metric: 'Integrated Solution Attach Lift',
      proposedTarget: '≥ +10.0 pp',
      observedValue: `${m.solutionAttachLiftPp >= 0 ? '+' : ''}${m.solutionAttachLiftPp.toFixed(1)} pp`,
      passed: m.solutionAttachLiftPp >= 10,
      criticalFailure: m.solutionAttachLiftPp < 3,
    },
    {
      id: 'PG-ARR',
      metric: 'Net-New ARR / Account Lift',
      proposedTarget: '≥ +15.0%',
      observedValue: `${m.netNewArrLiftPct >= 0 ? '+' : ''}${m.netNewArrLiftPct.toFixed(1)}%`,
      passed: m.netNewArrLiftPct >= 15,
      criticalFailure: m.netNewArrLiftPct < 5,
    },
    {
      id: 'PG-ADOPT',
      metric: 'Salesperson Adoption',
      proposedTarget: '≥ 80.0%',
      observedValue: `${m.repAdoptionPct.toFixed(1)}%`,
      passed: m.repAdoptionPct >= 80,
      criticalFailure: m.repAdoptionPct < 55,
    },
    {
      id: 'PG-SLA',
      metric: '48h SLA Compliance',
      proposedTarget: '≥ 95.0%',
      observedValue: `${m.slaCompliancePct.toFixed(1)}%`,
      passed: m.slaCompliancePct >= 95,
      criticalFailure: m.slaCompliancePct < 75,
    },
    {
      id: 'PG-DATA',
      metric: 'Required Data Completeness',
      proposedTarget: '≥ 95.0%',
      observedValue: `${m.dataCompletenessPct.toFixed(1)}%`,
      passed: m.dataCompletenessPct >= 95,
      criticalFailure: m.dataCompletenessPct < 80,
    },
    {
      id: 'PG-PROFIT',
      metric: 'Incremental Gross Profit (Net of Costs)',
      proposedTarget: '> ₹0 (Positive)',
      observedValue: `₹${(m.incrementalGrossProfitInr / 100000).toFixed(1)} L`,
      passed: m.incrementalGrossProfitInr > 0,
      criticalFailure: m.incrementalGrossProfitInr <= 0,
    },
    {
      id: 'PG-MARGIN',
      metric: 'Gross-Margin Integrity',
      proposedTarget: 'No material dilution (≥ -0.5 pp)',
      observedValue: `${m.grossMarginDeltaPp >= 0 ? '+' : ''}${m.grossMarginDeltaPp.toFixed(1)} pp`,
      passed: m.grossMarginDeltaPp >= -0.5,
      criticalFailure: m.grossMarginDeltaPp < -1.5,
    },
    {
      id: 'PG-HEADCOUNT',
      metric: 'Proportional Headcount Increase',
      proposedTarget: '0% (No extra reps)',
      observedValue: `${m.headcountIncreasePct.toFixed(0)}%`,
      passed: m.headcountIncreasePct <= 0,
      criticalFailure: m.headcountIncreasePct > 10,
    },
  ];

  const allPassed = gates.every((g) => g.passed);
  const anyCritical = gates.some((g) => g.criticalFailure);

  if (allPassed) {
    return {
      decision: 'SCALE',
      summary:
        'All proposed commercial, adoption, data-quality, and margin gates met. Recommend scaling to full Creative Newtech customer book.',
      gates,
    };
  }

  if (anyCritical) {
    return {
      decision: 'STOP_OR_REDESIGN',
      summary:
        'Critical threshold breached (negative gross profit, severe margin dilution, poor data completeness, or collapsed adoption). Stop rollout and redesign.',
      gates,
    };
  }

  return {
    decision: 'ITERATE',
    summary:
      'Core economics are viable without critical failure, but one or more conversion/adoption/data gates missed target. Iterate before scaling.',
    gates,
  };
}
