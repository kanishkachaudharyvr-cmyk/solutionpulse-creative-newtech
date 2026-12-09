import { describe, expect, it } from 'vitest';
import {
  ACCOUNTS,
  CONTRACTS,
  CUSTOMER_INTERACTIONS,
  DEFAULT_POLICY,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SALES_REPS,
  SOLUTION_BLUEPRINTS,
} from '../../data/seed';
import { HISTORICAL_COHORT_RECORDS } from '../../data/historicalCohort';
import {
  computeInstalledBase,
  evaluateAccountBlueprints,
} from '../installedBase';
import {
  acceptOpportunityTransition,
  calculateQuoteSummary,
  closeOpportunityTransition,
  computePeerEvidence,
  evaluateRejectionLabScenarios,
  generateDraftQuoteTransition,
  generateInitialOpportunities,
  moveOpportunityToNegotiation,
  reEvaluateOpportunitiesForPolicy,
  recordInvoiceSettlementTransition,
  runGuardrailChecks,
  simulateSlaBreachTransition,
  toggleAddOnOnOpportunity,
  validateLifecycleTransition,
} from '../opportunityEngine';
import {
  normalizeCurrencyInr,
  normalizeSku,
  validateAndNormalizeDataset,
} from '../validation';
import {
  buildSolutionOpportunityGraph,
  optimizeSolutionBundle,
} from '../solutionGraph';
import {
  COMMERCIAL_SCENARIO_PRESETS,
  computeCommercialImpact,
} from '../commercialImpact';
import { runScaleBenchmarkSuite } from '../benchmark';
import { runSyntheticEvaluation } from '../evaluation';
import {
  DEFAULT_SIMULATED_PILOT_METRICS,
  evaluatePilotDecision,
} from '../pilotGovernance';

describe('SolutionPulse Comprehensive Verification Suite (Phases 1–14)', () => {
  it('1. Data validation: normalizes SKUs & USD currency, resolves duplicate orders, quarantines conflicting records', () => {
    expect(normalizeSku('FORTI-NGFW-400').sku).toBe('NGFW-PRO-400');
    expect(normalizeCurrencyInr(1000, 'USD').valueInr).toBe(84000);

    const { cleanOrders, report } = validateAndNormalizeDataset(
      ACCOUNTS,
      ORDER_LINES,
      PRODUCT_CATALOG,
      DEFAULT_POLICY.maxDataStalenessDays,
    );

    expect(report.duplicateOrdersResolvedCount).toBeGreaterThanOrEqual(1);
    expect(report.conflictingRecordsCount).toBe(1);
    expect(report.staleAccountsCount).toBeGreaterThanOrEqual(1); // ACC-009 stale
    expect(report.unknownFieldsCount).toBe(1); // ACC-005 legacy firewall
    expect(report.normalizedSkusCount).toBeGreaterThanOrEqual(1);
    expect(report.currencyConvertedCount).toBeGreaterThanOrEqual(1);
    // Duplicate order ORD-9012 ZohoCRM-Shadow must be filtered out of cleanOrders
    expect(
      cleanOrders.filter((o) => o.orderId === 'ORD-9012').length,
    ).toBe(1);
  });

  it('2. Traceable Layer-2 cohorts: computes Bayesian-smoothed attach rates from real peer records (no hardcoded overrides)', () => {
    const apex = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const bp01 = SOLUTION_BLUEPRINTS.find((b) => b.id === 'BP-01')!;
    const ztna = PRODUCT_CATALOG.find((p) => p.sku === 'ZTNA-GATEWAY-100')!;

    const evidence = computePeerEvidence(
      apex,
      bp01,
      ztna,
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      HISTORICAL_COHORT_RECORDS,
      DEFAULT_POLICY,
    );

    // 2 active SI peers in BP-01 (ACC-002, ACC-014) + 9 historical SI records in BP-01 = 11 total; 7 attached ZTNA-GATEWAY-100
    expect(evidence.cohortSize).toBe(11);
    expect(evidence.attachCount).toBe(7);
    expect(evidence.rawAttachRatePct).toBe(Math.round((7 / 11) * 100));
    // Bayesian smoothed with Beta(2,2): (7+2)/(11+4) = 9/15 = 60%
    expect(evidence.attachRatePct).toBe(60);
    expect(evidence.sourceRecordIds.length).toBe(11);
    // Self must never be included in sourceRecordIds
    expect(evidence.sourceRecordIds).not.toContain('ACC-001');
  });

  it('3. Invariants: arithmetic, 70/30 credit split summing to 100%, and one-time vs recurring separation', () => {
    const { cleanOrders } = validateAndNormalizeDataset(
      ACCOUNTS,
      ORDER_LINES,
      PRODUCT_CATALOG,
    );
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );

    const apexOpp = opportunities.find(
      (o) => o.accountId === 'ACC-001' && o.blueprintId === 'BP-01' && o.recommendedSku === 'ZTNA-GATEWAY-100',
    )!;
    expect(apexOpp).toBeDefined();

    const baseQuote = calculateQuoteSummary(apexOpp, PRODUCT_CATALOG, DEFAULT_POLICY);
    expect(baseQuote.oneTimeRevenueInr).toBe(360000);
    expect(baseQuote.recurringArrInr).toBe(0);
    expect(baseQuote.blendedMarginPct).toBeCloseTo(23.0, 1);
    expect(baseQuote.leadOwnerCreditInr + baseQuote.collaboratorCreditInr).toBe(
      baseQuote.totalDealValueInr,
    );

    const apexAcc = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const { updated } = toggleAddOnOnOpportunity(
      apexOpp,
      'AMC-NET-24X7',
      apexAcc,
      cleanOrders,
      CONTRACTS,
      PRODUCT_CATALOG,
      DEFAULT_POLICY,
      CUSTOMER_INTERACTIONS,
    );
    const combinedQuote = calculateQuoteSummary(updated, PRODUCT_CATALOG, DEFAULT_POLICY);
    expect(combinedQuote.oneTimeRevenueInr).toBe(360000);
    expect(combinedQuote.recurringArrInr).toBe(145000);
    expect(combinedQuote.totalDealValueInr).toBe(505000);
    expect(combinedQuote.leadOwnerCreditInr).toBe(353500);
    expect(combinedQuote.collaboratorCreditInr).toBe(151500);
  });

  it('4. Layer-1 guardrails: incompatible, out-of-stock, active contract, objection hold & margin floor cannot be bypassed', () => {
    const enterpriseAcc = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const ztna = PRODUCT_CATALOG.find((p) => p.sku === 'ZTNA-GATEWAY-100')!;
    const compatFail = runGuardrailChecks(
      enterpriseAcc,
      ztna,
      [],
      new Set(),
      new Set(),
      new Set(),
      new Set(),
      new Set(),
      CUSTOMER_INTERACTIONS,
      DEFAULT_POLICY,
    );
    expect(compatFail.allPassed).toBe(false);
    expect(compatFail.rejectionCodes).toContain('COMPATIBILITY_MISMATCH');
    expect(compatFail.rejectionCodes).toContain('PREREQUISITE_MISSING');

    // Objection hold on ACC-006 Vindhya COOL-INROW-20KW
    const vindhya = ACCOUNTS.find((a) => a.id === 'ACC-006')!;
    const cooling = PRODUCT_CATALOG.find((p) => p.sku === 'COOL-INROW-20KW')!;
    const objFail = runGuardrailChecks(
      vindhya,
      cooling,
      [],
      new Set(['dc-rack']),
      new Set(),
      new Set(),
      new Set(),
      new Set(),
      CUSTOMER_INTERACTIONS,
      DEFAULT_POLICY,
    );
    expect(objFail.allPassed).toBe(false);
    expect(objFail.rejectionCodes).toContain('CUSTOMER_OBJECTION_HOLD');

    // Low-margin BULK-DISP-75 blocked
    const { cleanOrders } = validateAndNormalizeDataset(ACCOUNTS, ORDER_LINES, PRODUCT_CATALOG);
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );
    const lowMarginOpp = opportunities.find((o) => o.recommendedSku === 'BULK-DISP-75')!;
    expect(lowMarginOpp.status).toBe('BLOCKED_GUARDRAIL');
    expect(lowMarginOpp.rejectionReasonCodes).toContain('BELOW_MARGIN_FLOOR');

    // Raising margin floor to 22% dynamically blocks sub-22% opportunities
    const stricter = reEvaluateOpportunitiesForPolicy(
      opportunities,
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      PRODUCT_CATALOG,
      { ...DEFAULT_POLICY, marginFloorPct: 22 },
      CUSTOMER_INTERACTIONS,
    );
    const upsOpp = stricter.find((o) => o.recommendedSku === 'UPS-RACK-10KVA')!;
    expect(upsOpp.guardrailPassed).toBe(false);
  });

  it('5. Cross-blueprint & cross-division deduplication prevents pipeline inflation', () => {
    const { cleanOrders } = validateAndNormalizeDataset(ACCOUNTS, ORDER_LINES, PRODUCT_CATALOG);
    const { opportunities, suppressedDuplicates } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );
    // Every active opportunity has a unique canonicalKey (account::sku::window)
    const keys = opportunities.map((o) => o.canonicalKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(suppressedDuplicates.length).toBeGreaterThanOrEqual(1);
    expect(suppressedDuplicates.every((d) => d.status === 'SUPPRESSED_DUPLICATE')).toBe(true);
  });

  it('6. Rep attention-budget capacity: active queue strictly <= 5 per rep; overflow preserved in DEFERRED_CAPACITY', () => {
    const { cleanOrders } = validateAndNormalizeDataset(ACCOUNTS, ORDER_LINES, PRODUCT_CATALOG);
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );

    const activeByRep = new Map<string, number>();
    for (const o of opportunities) {
      if (o.status === 'ASSIGNED') {
        activeByRep.set(o.leadOwnerId, (activeByRep.get(o.leadOwnerId) ?? 0) + 1);
      }
    }
    for (const count of activeByRep.values()) {
      expect(count).toBeLessThanOrEqual(DEFAULT_POLICY.maxQueueItemsPerRep);
    }
    const deferred = opportunities.filter((o) => o.status === 'DEFERRED_CAPACITY');
    expect(deferred.length).toBeGreaterThanOrEqual(1);
  });

  it('7. Full Revenue Lifecycle: valid/invalid transitions, WON does not auto-realize revenue without invoice', () => {
    const { cleanOrders } = validateAndNormalizeDataset(ACCOUNTS, ORDER_LINES, PRODUCT_CATALOG);
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );
    const apexOpp = opportunities.find(
      (o) => o.accountId === 'ACC-001' && o.recommendedSku === 'ZTNA-GATEWAY-100',
    )!;

    // Invalid jump ASSIGNED -> WON must fail
    expect(() => validateLifecycleTransition('ASSIGNED', 'WON')).toThrow(
      /Invalid lifecycle transition/,
    );

    const { updated: accepted } = acceptOpportunityTransition(
      apexOpp,
      'Apex Infra Systems',
      'Aarav Mehta',
      'Sneha Iyer',
      DEFAULT_POLICY,
    );
    expect(accepted.status).toBe('ACCEPTED');

    const { updated: quoted } = generateDraftQuoteTransition(
      accepted,
      'Apex Infra Systems',
      'Aarav Mehta',
      PRODUCT_CATALOG,
      DEFAULT_POLICY,
    );
    expect(quoted.status).toBe('QUOTED');
    expect(quoted.quotedOneTimeInr).toBe(360000);
    expect(quoted.realizedOneTimeInr).toBe(0);

    const { updated: neg } = moveOpportunityToNegotiation(
      quoted,
      'Apex Infra Systems',
      'Aarav Mehta',
    );
    expect(neg.status).toBe('NEGOTIATION');

    const { updated: won } = closeOpportunityTransition(
      neg,
      'WON',
      'Apex Infra Systems',
      'Aarav Mehta',
    );
    expect(won.status).toBe('WON');
    // Crucial invariant: WON alone must NOT realize revenue without invoice settlement!
    expect(won.realizedOneTimeInr).toBe(0);
    expect(won.realizedArrInr).toBe(0);

    const { updated: settled } = recordInvoiceSettlementTransition(
      won,
      {
        invoiceId: 'INV-2026-8801',
        opportunityId: won.id,
        accountId: won.accountId,
        issuedAt: '2026-12-09T10:00:00+05:30',
        oneTimeRealizedInr: 360000,
        arrRealizedInr: 0,
        realizedGrossMarginPct: 23.0,
      },
      'Apex Infra Systems',
      'Finance ERP',
    );
    expect(settled.realizedOneTimeInr).toBe(360000);
    expect(settled.invoiceRef).toBe('INV-2026-8801');

    // Cannot transition out of terminal WON state
    expect(() => validateLifecycleTransition('WON', 'LOST')).toThrow();

    // Deterministic 48h SLA breach
    const { updated: breached, events: breachEvents } = simulateSlaBreachTransition(
      accepted,
      'Apex Infra Systems',
      SALES_REPS,
      DEFAULT_POLICY,
    );
    expect(breached.slaBreached).toBe(true);
    expect(breached.status).toBe('REASSIGNED');
    expect(breached.leadOwnerId).not.toBe(accepted.leadOwnerId);
    expect(breachEvents.map((e) => e.eventType)).toEqual([
      'SLA_BREACH_SIMULATED',
      'REASSIGNED',
    ]);
  });

  it('8. Unknown-data isolation & insufficient-cohort abstention never fabricate gaps or scores', () => {
    const deccan = ACCOUNTS.find((a) => a.id === 'ACC-005')!;
    const installed = computeInstalledBase(deccan, ORDER_LINES, CONTRACTS, PRODUCT_CATALOG);
    expect(installed.validInstalledSkus.has('NGFW-PRO-400')).toBe(false);

    const bp01Eval = evaluateAccountBlueprints(deccan, SOLUTION_BLUEPRINTS, installed).find(
      (b) => b.blueprint.id === 'BP-01',
    )!;
    expect(bp01Eval.slotEvaluations.find((s) => s.slot.slotId === 'SLOT-FW')?.state).toBe(
      'UNKNOWN_DATA',
    );

    const { cleanOrders } = validateAndNormalizeDataset(ACCOUNTS, ORDER_LINES, PRODUCT_CATALOG);
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );
    const metro = opportunities.find(
      (o) => o.accountId === 'ACC-009' && o.recommendedSku === 'DCIM-MON-ARR',
    )!;
    expect(metro.confidence).toBe('INSUFFICIENT_DATA');
    expect(metro.status).toBe('INSUFFICIENT_DATA');
  });

  it('9. Solution Opportunity Graph & constraint-aware bundle optimizer maximize completeness within budget & margin floor', () => {
    const apex = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const bp01 = SOLUTION_BLUEPRINTS.find((b) => b.id === 'BP-01')!;
    const installed = computeInstalledBase(apex, ORDER_LINES, CONTRACTS, PRODUCT_CATALOG);

    const graph = buildSolutionOpportunityGraph([bp01], PRODUCT_CATALOG, apex, installed);
    expect(graph.edges.some((e) => e.relation === 'OWNS')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'ENABLES_SERVICE')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'BELONGS_TO_SOLUTION')).toBe(true);

    const bundle = optimizeSolutionBundle(apex, bp01, PRODUCT_CATALOG, installed, DEFAULT_POLICY, 600000);
    expect(bundle.passesMarginFloor).toBe(true);
    expect(bundle.withinBudget).toBe(true);
    expect(bundle.completenessAfterPct).toBeGreaterThan(bundle.completenessBeforePct);
  });

  it('10. Rejection Lab, Commercial Impact, Scale Benchmark Determinism, Evaluation & Pilot Gates', () => {
    const labResults = evaluateRejectionLabScenarios(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
      DEFAULT_POLICY,
    );
    expect(labResults.length).toBe(9);
    expect(labResults.some((r) => r.finalDecision === 'REJECTED')).toBe(true);
    expect(labResults.some((r) => r.finalDecision === 'HELD_UNKNOWN')).toBe(true);

    const baseImpact = computeCommercialImpact(COMMERCIAL_SCENARIO_PRESETS.Base, 'Base');
    expect(baseImpact.sixMonthRecognizedArrInr).toBe(
      Math.round(baseImpact.incrementalAnnualizedArrInr * 0.5),
    );

    // Deterministic scale benchmark check (15 & 100 accounts)
    const b1 = runScaleBenchmarkSuite([15, 100], 6, 20261212, 1);
    const b2 = runScaleBenchmarkSuite([15, 100], 6, 20261212, 1);
    expect(b1[1].opportunityCount).toBe(b2[1].opportunityCount);
    expect(b1[1].deterministicVerified).toBe(true);

    // Synthetic evaluation check
    const evalSummary = runSyntheticEvaluation();
    expect(evalSummary.futureLeakageExcluded).toBe(true);
    expect(evalSummary.baselines[0].guardrailViolationRatePct).toBe(0);

    // Pilot decision gates
    expect(evaluatePilotDecision(DEFAULT_SIMULATED_PILOT_METRICS).decision).toBe('SCALE');
    expect(
      evaluatePilotDecision({
        ...DEFAULT_SIMULATED_PILOT_METRICS,
        incrementalGrossProfitInr: -500000,
      }).decision,
    ).toBe('STOP_OR_REDESIGN');
  });
});
