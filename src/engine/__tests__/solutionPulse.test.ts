import { describe, expect, it } from 'vitest';
import {
  ACCOUNTS,
  CONTRACTS,
  DEFAULT_POLICY,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SALES_REPS,
  SOLUTION_BLUEPRINTS,
} from '../../data/seed';
import {
  computeInstalledBase,
  evaluateAccountBlueprints,
} from '../installedBase';
import {
  acceptOpportunityTransition,
  calculateQuoteSummary,
  generateDraftQuoteTransition,
  generateInitialOpportunities,
  reEvaluateOpportunitiesForPolicy,
  runGuardrailChecks,
  simulateSlaBreachTransition,
  toggleAddOnOnOpportunity,
} from '../opportunityEngine';

describe('SolutionPulse Domain & Acceptance Tests (Section 7)', () => {
  it('1. Arithmetic: separates one-time vs recurring ARR, computes blended margin and 70/30 credit split', () => {
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
    );
    const apexOpp = opportunities.find((o) => o.id === 'OPP-APEX-BP01')!;
    expect(apexOpp).toBeDefined();

    const baseQuote = calculateQuoteSummary(apexOpp, PRODUCT_CATALOG, DEFAULT_POLICY);
    // ZTNA-GATEWAY-100: 360,000 one-time, cost 277,200 (23% margin)
    expect(baseQuote.oneTimeRevenueInr).toBe(360000);
    expect(baseQuote.recurringArrInr).toBe(0);
    expect(baseQuote.blendedMarginPct).toBeCloseTo(23.0, 1);
    expect(baseQuote.leadOwnerCreditInr).toBe(252000); // 70%
    expect(baseQuote.collaboratorCreditInr).toBe(108000); // 30%

    // Toggle recurring AMC-NET-24X7 (145,000 ARR, cost 89,900)
    const apexAcc = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const { updated } = toggleAddOnOnOpportunity(
      apexOpp,
      'AMC-NET-24X7',
      apexAcc,
      ORDER_LINES,
      CONTRACTS,
      PRODUCT_CATALOG,
      DEFAULT_POLICY,
    );
    const combinedQuote = calculateQuoteSummary(updated, PRODUCT_CATALOG, DEFAULT_POLICY);
    expect(combinedQuote.oneTimeRevenueInr).toBe(360000);
    expect(combinedQuote.recurringArrInr).toBe(145000);
    expect(combinedQuote.totalDealValueInr).toBe(505000);
    expect(combinedQuote.blendedMarginPct).toBeGreaterThan(23);
    expect(combinedQuote.leadOwnerCreditInr).toBe(353500);
    expect(combinedQuote.collaboratorCreditInr).toBe(151500);
  });

  it('2. SKU compatibility & Layer-1 hard constraints run before ranking', () => {
    const enterpriseAcc = ACCOUNTS.find((a) => a.id === 'ACC-001')!;
    const ztna = PRODUCT_CATALOG.find((p) => p.sku === 'ZTNA-GATEWAY-100')!;
    // Without 'zero-trust-ready' in installed tags, compatibility check must fail!
    const { checks, allPassed } = runGuardrailChecks(
      enterpriseAcc,
      ztna,
      [],
      new Set(),
      new Set(),
      new Set(),
      DEFAULT_POLICY,
    );
    expect(allPassed).toBe(false);
    expect(checks.find((c) => c.id === 'GR-COMPAT')?.passed).toBe(false);
  });

  it('3. Duplicate suppression prevents duplicate active opportunities for same account + blueprint + SKU + window', () => {
    const { opportunities, suppressedDuplicates } = generateInitialOpportunities(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
    );
    const eastOpps = opportunities.filter((o) => o.accountId === 'ACC-007');
    expect(eastOpps.length).toBe(1);
    expect(suppressedDuplicates.length).toBe(1);
    expect(suppressedDuplicates[0].status).toBe('SUPPRESSED_DUPLICATE');
    expect(suppressedDuplicates[0].dedupKey).toBe(eastOpps[0].dedupKey);
  });

  it('4. Margin guardrail blocks low-margin SKU and cannot be overridden by high score', () => {
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
    );
    const lowMarginOpp = opportunities.find((o) => o.id === 'OPP-NAVR-BP04-LOW')!;
    expect(lowMarginOpp).toBeDefined();
    expect(lowMarginOpp.guardrailPassed).toBe(false);
    expect(lowMarginOpp.status).toBe('BLOCKED_GUARDRAIL');
    expect(() =>
      generateDraftQuoteTransition(
        lowMarginOpp,
        'Navrang Tech Distributors',
        'Rohan Kulkarni',
        PRODUCT_CATALOG,
        DEFAULT_POLICY,
      ),
    ).toThrow(/Margin guardrail blocked/);

    // Raising margin floor dynamically to 22% should block sub-22% opportunities
    const stricter = reEvaluateOpportunitiesForPolicy(
      opportunities,
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      PRODUCT_CATALOG,
      { ...DEFAULT_POLICY, marginFloorPct: 22 },
    );
    const bhart = stricter.find((o) => o.id === 'OPP-BHRT-BP03')!; // NVR-AI-32CH = 22.0% passes
    expect(bhart.guardrailPassed).toBe(true);
    const apexS = stricter.find((o) => o.id === 'OPP-APEX-BP01')!; // 23% passes
    expect(apexS.guardrailPassed).toBe(true);
    const apexSouth = stricter.find((o) => o.id === 'OPP-APEXS-BP06')!; // UPS 17% fails 22%
    expect(apexSouth.guardrailPassed).toBe(false);
    expect(apexSouth.status).toBe('BLOCKED_GUARDRAIL');
  });

  it('5. State transitions: OPEN -> ACCEPTED -> QUOTED and deterministic 48h SLA breach -> REASSIGNED', () => {
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
    );
    const apexOpp = opportunities.find((o) => o.id === 'OPP-APEX-BP01')!;
    expect(apexOpp.status).toBe('OPEN');

    const { updated: accepted, event: acceptEvt } = acceptOpportunityTransition(
      apexOpp,
      'Apex Infra Systems',
      'Aarav Mehta',
      'Sneha Iyer',
      DEFAULT_POLICY,
    );
    expect(accepted.status).toBe('ACCEPTED');
    expect(acceptEvt.eventType).toBe('ACCEPTED');

    const { updated: quoted, event: quoteEvt } = generateDraftQuoteTransition(
      accepted,
      'Apex Infra Systems',
      'Aarav Mehta',
      PRODUCT_CATALOG,
      DEFAULT_POLICY,
    );
    expect(quoted.status).toBe('QUOTED');
    expect(quoteEvt.eventType).toBe('QUOTE_GENERATED');

    // Deterministic 48h SLA breach simulation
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

  it('6. Unknown data handling & insufficient cohort support are never fabricated into false gaps or scores', () => {
    // Unknown field on ACC-005 Deccan Precision Manufacturing (BP-01 SLOT-FW)
    const deccan = ACCOUNTS.find((a) => a.id === 'ACC-005')!;
    const installed = computeInstalledBase(
      deccan,
      ORDER_LINES,
      CONTRACTS,
      PRODUCT_CATALOG,
    );
    // Unverified legacy order must NOT be placed into validInstalledSkus
    expect(installed.validInstalledSkus.has('NGFW-PRO-400')).toBe(false);
    expect(installed.flaggedOrders.length).toBe(1);

    const bp01Eval = evaluateAccountBlueprints(
      deccan,
      SOLUTION_BLUEPRINTS,
      installed,
    ).find((b) => b.blueprint.id === 'BP-01')!;
    const fwSlot = bp01Eval.slotEvaluations.find(
      (s) => s.slot.slotId === 'SLOT-FW',
    )!;
    expect(fwSlot.state).toBe('UNKNOWN_DATA');

    // Insufficient data state on ACC-009 MetroLink Channel Hub (cohortSize = 2 < 3)
    const { opportunities } = generateInitialOpportunities(
      ACCOUNTS,
      ORDER_LINES,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
    );
    const metroOpp = opportunities.find((o) => o.id === 'OPP-METR-BP06')!;
    expect(metroOpp.confidence).toBe('INSUFFICIENT_DATA');
    expect(metroOpp.status).toBe('INSUFFICIENT_DATA');
  });
});
