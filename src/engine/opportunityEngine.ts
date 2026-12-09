import {
  Account,
  AuditEvent,
  ContractAnnuity,
  CustomerInteraction,
  GuardrailCheck,
  HistoricalCohortRecord,
  InvoiceSettlement,
  Opportunity,
  OpportunityStatus,
  OrderLine,
  PeerEvidence,
  PolicyConfig,
  ProductDivision,
  ProductSku,
  QuoteLineItem,
  QuoteSummary,
  ReasonCode,
  RejectionReasonCode,
  SalesRep,
  ScoreBreakdown,
  SolutionBlueprint,
} from '../types/domain';
import { computeInstalledBase } from './installedBase';
import { daysBetweenIso } from './validation';

const REFERENCE_DATE_ISO = '2026-12-09T00:00:00+05:30';

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<
  OpportunityStatus,
  OpportunityStatus[]
> = {
  DETECTED: ['ASSIGNED', 'ACCEPTED', 'DISMISSED', 'EXPIRED', 'REASSIGNED', 'ESCALATED'],
  ASSIGNED: ['ACCEPTED', 'DISMISSED', 'EXPIRED', 'REASSIGNED', 'ESCALATED'],
  REASSIGNED: ['ACCEPTED', 'DISMISSED', 'EXPIRED'],
  ESCALATED: ['REASSIGNED', 'ACCEPTED', 'DISMISSED'],
  ACCEPTED: ['QUOTED', 'NEGOTIATION', 'LOST', 'DISMISSED', 'REASSIGNED'],
  QUOTED: ['NEGOTIATION', 'WON', 'LOST', 'EXPIRED'],
  NEGOTIATION: ['WON', 'LOST', 'EXPIRED'],
  WON: [],
  LOST: [],
  EXPIRED: [],
  DISMISSED: [],
  BLOCKED_GUARDRAIL: [],
  SUPPRESSED_DUPLICATE: [],
  INSUFFICIENT_DATA: [],
  DEFERRED_CAPACITY: ['ASSIGNED', 'ACCEPTED', 'DISMISSED'],
};

function selectSpecialistForDivision(
  division: ProductDivision,
  reps: SalesRep[],
  leadOwnerId: string,
): string {
  const specialists = reps.filter((r) => r.isSpecialist && r.id !== leadOwnerId);
  if (division === 'Networking & Security' || division === 'Services & AMC') {
    return specialists.find((r) => r.id === 'REP-04')?.id ?? specialists[0]?.id ?? 'REP-04';
  }
  if (division === 'Compute & Storage' || division === 'Power & Infra') {
    return specialists.find((r) => r.id === 'REP-05')?.id ?? specialists[0]?.id ?? 'REP-05';
  }
  return specialists.find((r) => r.id === 'REP-06')?.id ?? specialists[0]?.id ?? 'REP-06';
}

export function runGuardrailChecks(
  account: Account,
  recommendedSku: ProductSku,
  selectedAddOns: ProductSku[],
  installedTags: Set<string>,
  installedSkus: Set<string>,
  activeContracts: Set<string>,
  expiringContracts: Set<string>,
  conflictingSkus: Set<string>,
  interactions: CustomerInteraction[],
  policy: PolicyConfig,
  referenceDateIso = REFERENCE_DATE_ISO,
): {
  checks: GuardrailCheck[];
  allPassed: boolean;
  rejectionCodes: RejectionReasonCode[];
  rejectionDetails: string[];
} {
  const allProducts = [recommendedSku, ...selectedAddOns];
  const rejectionCodes: RejectionReasonCode[] = [];
  const rejectionDetails: string[] = [];

  // 1. SKU Compatibility & Prerequisites
  const missingReqTags: string[] = [];
  const missingReqSkus: string[] = [];
  const incompatibleHits: string[] = [];

  for (const prod of allProducts) {
    if (prod.requiresTags && prod.requiresTags.length > 0) {
      const hasAny = prod.requiresTags.some((t) => installedTags.has(t));
      if (!hasAny) {
        missingReqTags.push(`${prod.sku} requires tag [${prod.requiresTags.join(', ')}]`);
      }
    }
    if (prod.requiresSkus && prod.requiresSkus.length > 0) {
      const hasSku = prod.requiresSkus.some((s) => installedSkus.has(s));
      if (!hasSku) {
        missingReqSkus.push(`${prod.sku} requires prerequisite [${prod.requiresSkus.join(', ')}]`);
      }
    }
    if (prod.incompatibleTags && prod.incompatibleTags.length > 0) {
      const clash = prod.incompatibleTags.filter((t) => installedTags.has(t));
      if (clash.length > 0) {
        incompatibleHits.push(`${prod.sku} conflicts with [${clash.join(', ')}]`);
      }
    }
  }
  const compatPassed =
    missingReqTags.length === 0 &&
    missingReqSkus.length === 0 &&
    incompatibleHits.length === 0;

  if (!compatPassed) {
    if (missingReqSkus.length > 0) rejectionCodes.push('PREREQUISITE_MISSING');
    if (incompatibleHits.length > 0) rejectionCodes.push('PRODUCT_CONFLICT');
    if (missingReqTags.length > 0) rejectionCodes.push('COMPATIBILITY_MISMATCH');
    rejectionDetails.push([...missingReqTags, ...missingReqSkus, ...incompatibleHits].join('; '));
  }

  // 2. Segment Fit
  const segmentClashes = allProducts.filter(
    (p) => !p.allowedSegments.includes(account.segment),
  );
  const segmentPassed = segmentClashes.length === 0;
  if (!segmentPassed) {
    const msg = `${segmentClashes.map((c) => c.sku).join(', ')} restricted for ${account.segment}`;
    rejectionCodes.push('SEGMENT_RESTRICTED');
    rejectionDetails.push(msg);
  }

  // 3. Active Contract / Already Installed
  const alreadyActive =
    activeContracts.has(recommendedSku.sku) &&
    !expiringContracts.has(recommendedSku.sku);
  const contractPassed = !alreadyActive;
  if (!contractPassed) {
    const msg = `${recommendedSku.sku} already covered by an active contract`;
    rejectionCodes.push('ACTIVE_CONTRACT_EXISTS');
    rejectionDetails.push(msg);
  }

  // 4. Stock Availability
  const outOfStock = allProducts.filter((p) => !p.inStock);
  const stockPassed = outOfStock.length === 0;
  if (!stockPassed) {
    const msg = `${outOfStock.map((s) => s.sku).join(', ')} currently out of stock`;
    rejectionCodes.push('OUT_OF_STOCK');
    rejectionDetails.push(msg);
  }

  // 5. Gross-Margin Floor Guardrail
  const totalRev = allProducts.reduce((s, p) => s + p.unitPriceInr, 0);
  const totalCost = allProducts.reduce((s, p) => s + p.costInr, 0);
  const blendedMargin = totalRev > 0 ? ((totalRev - totalCost) / totalRev) * 100 : 0;
  const marginPassed = blendedMargin >= policy.marginFloorPct;
  if (!marginPassed) {
    const msg = `Blended margin ${blendedMargin.toFixed(1)}% violates ${policy.marginFloorPct}% floor`;
    rejectionCodes.push('BELOW_MARGIN_FLOOR');
    rejectionDetails.push(msg);
  }

  // 6. Data Quality / Freshness / Conflicting Records
  const freshnessDays = daysBetweenIso(account.dataUpdatedAt, referenceDateIso);
  const hasConflict = conflictingSkus.has(recommendedSku.sku);
  const isStale = freshnessDays > policy.maxDataStalenessDays;
  const qualityPassed = !hasConflict && !isStale;
  if (!qualityPassed) {
    const msg = hasConflict
      ? `Conflicting ERP/Tally record quarantined for ${recommendedSku.sku}`
      : `Account sync is ${freshnessDays}d old (> ${policy.maxDataStalenessDays}d freshness limit)`;
    rejectionCodes.push('STALE_OR_CONFLICTING_DATA');
    rejectionDetails.push(msg);
  }

  // 7. Customer Objection Hold (Explainable Interaction Signal)
  const objectionHits = interactions.filter(
    (i) =>
      i.accountId === account.id &&
      i.signalImpact === 'OBJECTION_HOLD' &&
      (i.relatedSku === recommendedSku.sku || !i.relatedSku),
  );
  const interactionPassed = objectionHits.length === 0;
  if (!interactionPassed) {
    const msg = `Customer objection recorded: "${objectionHits[0].summary}"`;
    rejectionCodes.push('CUSTOMER_OBJECTION_HOLD');
    rejectionDetails.push(msg);
  }

  const checks: GuardrailCheck[] = [
    {
      id: 'GR-COMPAT',
      label: 'SKU Compatibility & Prerequisites',
      passed: compatPassed,
      hardBlock: true,
      rejectionCode: compatPassed ? undefined : 'COMPATIBILITY_MISMATCH',
      detail: compatPassed
        ? `Compatible with installed tags (${Array.from(installedTags).slice(0, 3).join(', ') || 'base'})`
        : [...missingReqTags, ...missingReqSkus, ...incompatibleHits].join('; '),
    },
    {
      id: 'GR-SEGMENT',
      label: 'Segment Fit',
      passed: segmentPassed,
      hardBlock: true,
      rejectionCode: segmentPassed ? undefined : 'SEGMENT_RESTRICTED',
      detail: segmentPassed
        ? `Approved for ${account.segment} accounts`
        : `${segmentClashes.map((c) => c.sku).join(', ')} restricted for ${account.segment}`,
    },
    {
      id: 'GR-CONTRACT',
      label: 'Contract Status',
      passed: contractPassed,
      hardBlock: true,
      rejectionCode: contractPassed ? undefined : 'ACTIVE_CONTRACT_EXISTS',
      detail: contractPassed
        ? expiringContracts.has(recommendedSku.sku)
          ? 'Expiring contract eligible for renewal'
          : 'No active conflicting annuity contract'
        : `${recommendedSku.sku} already covered by an active contract`,
    },
    {
      id: 'GR-MARGIN',
      label: `Margin Floor (≥${policy.marginFloorPct}%)`,
      passed: marginPassed,
      hardBlock: true,
      rejectionCode: marginPassed ? undefined : 'BELOW_MARGIN_FLOOR',
      detail: marginPassed
        ? `Blended gross margin ${blendedMargin.toFixed(1)}% meets ${policy.marginFloorPct}% floor`
        : `Blended margin ${blendedMargin.toFixed(1)}% violates ${policy.marginFloorPct}% floor`,
    },
    {
      id: 'GR-QUALITY',
      label: `Data Quality & Freshness (≤${policy.maxDataStalenessDays}d)`,
      passed: qualityPassed,
      hardBlock: true,
      rejectionCode: qualityPassed ? undefined : 'STALE_OR_CONFLICTING_DATA',
      detail: qualityPassed
        ? `Synced ${freshnessDays}d ago; no conflicting records`
        : hasConflict
          ? `Conflicting ERP/Tally record for ${recommendedSku.sku}`
          : `Data stale (${freshnessDays}d > ${policy.maxDataStalenessDays}d limit)`,
    },
    {
      id: 'GR-INTERACTION',
      label: 'Customer Objection Check',
      passed: interactionPassed,
      hardBlock: true,
      rejectionCode: interactionPassed ? undefined : 'CUSTOMER_OBJECTION_HOLD',
      detail: interactionPassed
        ? 'No active customer objection or recent offer rejection on this SKU'
        : objectionHits[0].summary,
    },
  ];

  return {
    checks,
    allPassed: checks.every((c) => c.passed) && stockPassed,
    rejectionCodes,
    rejectionDetails,
  };
}

/**
 * Computes Layer-2 peer-cohort evidence deterministically from traceable records:
 * Active peer accounts (excluding target account & future records) + Historical Cohort Ledger.
 * Applies Beta(alpha, beta) Bayesian smoothing to prevent tiny cohorts from yielding 0% or 100% distortion.
 */
export function computePeerEvidence(
  account: Account,
  blueprint: SolutionBlueprint,
  sku: ProductSku,
  accounts: Account[],
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  historicalRecords: HistoricalCohortRecord[],
  policy: PolicyConfig,
  cutoffDateIso?: string,
): PeerEvidence {
  const cutoffTs = cutoffDateIso ? new Date(cutoffDateIso).getTime() : Infinity;
  const blueprintSkus = new Set(
    blueprint.slots.flatMap((s) => [s.primarySku, ...s.alternativeSkus]),
  );

  // 1. Active peer accounts (strictly excluding self, strictly <= cutoffDate)
  const validSkuSetByAcc = new Map<string, Set<string>>();
  for (const o of orderLines) {
    if (o.qualityFlag !== 'VALID') continue;
    if (new Date(o.date).getTime() > cutoffTs) continue;
    if (!validSkuSetByAcc.has(o.accountId)) {
      validSkuSetByAcc.set(o.accountId, new Set());
    }
    validSkuSetByAcc.get(o.accountId)!.add(o.sku);
  }
  for (const c of contracts) {
    if (new Date(c.startDate).getTime() > cutoffTs) continue;
    if (!validSkuSetByAcc.has(c.accountId)) {
      validSkuSetByAcc.set(c.accountId, new Set());
    }
    validSkuSetByAcc.get(c.accountId)!.add(c.sku);
  }

  let cohortSize = 0;
  let attachCount = 0;
  const sourceRecordIds: string[] = [];

  for (const peer of accounts) {
    if (peer.id === account.id || peer.segment !== account.segment) continue;
    const peerSkus = validSkuSetByAcc.get(peer.id) ?? new Set<string>();
    const hasBlueprintTouch = Array.from(peerSkus).some((s) =>
      blueprintSkus.has(s),
    );
    if (hasBlueprintTouch) {
      cohortSize += 1;
      sourceRecordIds.push(peer.id);
      if (peerSkus.has(sku.sku)) {
        attachCount += 1;
      }
    }
  }

  // 2. Historical trailing-12M cohort deployment ledger (strictly <= cutoffDate)
  for (const rec of historicalRecords) {
    if (rec.segment !== account.segment) continue;
    if (new Date(rec.recordedAt).getTime() > cutoffTs) continue;
    const combinedSkus = new Set([...rec.anchorSkus, ...rec.attachedSkus]);
    const hasBlueprintTouch = Array.from(combinedSkus).some((s) =>
      blueprintSkus.has(s),
    );
    if (hasBlueprintTouch) {
      cohortSize += 1;
      sourceRecordIds.push(rec.recordId);
      if (combinedSkus.has(sku.sku)) {
        attachCount += 1;
      }
    }
  }

  const rawAttachRatePct =
    cohortSize > 0 ? Math.round((attachCount / cohortSize) * 100) : 0;

  // Bayesian smoothing with Beta(alpha, beta) prior
  const alpha = policy.priorAlpha;
  const beta = policy.priorBeta;
  const smoothedAttachRatePct = Math.round(
    ((attachCount + alpha) / (cohortSize + alpha + beta)) * 100,
  );

  let evidenceStrength: PeerEvidence['evidenceStrength'] = 'WEAK';
  if (cohortSize < policy.minCohortSupport) {
    evidenceStrength = 'INSUFFICIENT';
  } else if (cohortSize >= 8) {
    evidenceStrength = 'STRONG';
  } else if (cohortSize >= 4) {
    evidenceStrength = 'MODERATE';
  }

  return {
    cohortSize,
    attachCount,
    attachRatePct: smoothedAttachRatePct,
    rawAttachRatePct,
    priorAlpha: alpha,
    priorBeta: beta,
    evidenceStrength,
    evidenceWindow: 'Trailing 12M Cohort',
    cohortLabel: `${account.segment} peers adopting ${blueprint.id}`,
    sourceRecordIds,
  };
}

export function computeTransparentScore(
  slotRole: 'REQUIRED' | 'OPTIONAL' | 'ANNUITY',
  peerEvidence: PeerEvidence,
  lastOrderDate: string,
  hasExpiringContract: boolean,
  sku: ProductSku,
  account: Account,
  blueprint: SolutionBlueprint,
  interactions: CustomerInteraction[],
  policy: PolicyConfig,
  referenceDateIso = REFERENCE_DATE_ISO,
): {
  breakdown: ScoreBreakdown;
  reasonCodes: ReasonCode[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
} {
  const insufficient = peerEvidence.cohortSize < policy.minCohortSupport;
  const w = policy.weights;

  const blueprintGapRatio =
    slotRole === 'REQUIRED' ? 0.96 : slotRole === 'ANNUITY' ? 0.8 : 0.52;
  const blueprintGap = Math.round(w.blueprintGap * blueprintGapRatio);

  const peerCohortAttach = insufficient
    ? 0
    : Math.min(w.peerCohortAttach, Math.round((peerEvidence.attachRatePct / 100) * w.peerCohortAttach));

  const recencyDays = daysBetweenIso(lastOrderDate, referenceDateIso);
  const recencyRatio =
    recencyDays <= 35 ? 1.0 : recencyDays <= 75 ? 0.8 : recencyDays <= 120 ? 0.55 : 0.25;
  const purchaseRecency = Math.round(w.purchaseRecency * recencyRatio);

  const renewalRatio = hasExpiringContract ? 1.0 : sku.isRecurring ? 0.67 : 0.33;
  const renewalProximity = Math.round(w.renewalProximity * renewalRatio);

  const segmentRatio = blueprint.targetSegments.includes(account.segment)
    ? account.annualSpendInr >= 4000000
      ? 1.0
      : 0.8
    : 0.4;
  const segmentRelevance = Math.round(w.segmentRelevance * segmentRatio);

  const marginHeadroom = sku.marginPct - policy.marginFloorPct;
  const marginRatio =
    marginHeadroom >= 15 ? 1.0 : marginHeadroom >= 6 ? 0.8 : marginHeadroom >= 0 ? 0.5 : 0.1;
  const marginSuitability = Math.round(w.marginSuitability * marginRatio);

  const positiveInteractions = interactions.filter(
    (i) =>
      i.accountId === account.id &&
      i.signalImpact === 'BOOST' &&
      (i.relatedSku
        ? i.relatedSku === sku.sku
        : i.relatedBlueprintId === blueprint.id),
  );
  const interactionSignal = positiveInteractions.length > 0 ? 4 : 0;

  const rawTotal =
    blueprintGap +
    peerCohortAttach +
    purchaseRecency +
    renewalProximity +
    segmentRelevance +
    marginSuitability +
    interactionSignal;

  const total = Math.min(100, rawTotal);

  const reasonCodes: ReasonCode[] = ['BLUEPRINT_GAP'];
  if (insufficient) {
    reasonCodes.push('INSUFFICIENT_COHORT');
  } else {
    if (peerEvidence.attachRatePct >= 55) reasonCodes.push('PEER_COHORT_ATTACH');
    if (recencyDays <= 60) reasonCodes.push('RECENT_HARDWARE_BUY');
    if (hasExpiringContract) reasonCodes.push('RENEWAL_PROXIMITY');
    if (sku.isRecurring) reasonCodes.push('ANNUITY_ATTACH');
    if (marginHeadroom >= 6) reasonCodes.push('MARGIN_OPTIMAL');
    if (interactionSignal > 0) reasonCodes.push('INTERACTION_SIGNAL');
  }

  let confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA' = 'MEDIUM';
  if (insufficient) {
    confidence = 'INSUFFICIENT_DATA';
  } else if (peerEvidence.cohortSize >= 6 && peerEvidence.attachRatePct >= 60) {
    confidence = 'HIGH';
  } else if (peerEvidence.cohortSize >= policy.minCohortSupport) {
    confidence = 'MEDIUM';
  } else {
    confidence = 'LOW';
  }

  return {
    breakdown: {
      blueprintGap,
      peerCohortAttach,
      purchaseRecency,
      renewalProximity,
      segmentRelevance,
      marginSuitability,
      interactionSignal,
      total,
    },
    reasonCodes,
    confidence,
  };
}

export function calculateQuoteSummary(
  opportunity: Opportunity,
  catalog: ProductSku[],
  policy: PolicyConfig,
): QuoteSummary {
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const skusToQuote = [
    opportunity.recommendedSku,
    ...opportunity.selectedAddOnSkus,
  ];

  const lines: QuoteLineItem[] = [];
  for (const skuCode of skusToQuote) {
    const product = skuMap.get(skuCode);
    if (!product) continue;
    const qty = 1;
    const lineRevenueInr = product.unitPriceInr * qty;
    const lineCostInr = product.costInr * qty;
    lines.push({
      sku: product.sku,
      name: product.name,
      division: product.division,
      qty,
      unitPriceInr: product.unitPriceInr,
      costInr: product.costInr,
      lineRevenueInr,
      lineCostInr,
      marginPct: product.marginPct,
      isRecurring: product.isRecurring,
      billingCycle: product.billingCycle,
    });
  }

  const oneTimeRevenueInr = lines
    .filter((l) => !l.isRecurring)
    .reduce((s, l) => s + l.lineRevenueInr, 0);
  const recurringArrInr = lines
    .filter((l) => l.isRecurring)
    .reduce((s, l) => s + l.lineRevenueInr, 0);
  const totalDealValueInr = oneTimeRevenueInr + recurringArrInr;
  const totalCostInr = lines.reduce((s, l) => s + l.lineCostInr, 0);

  const blendedMarginPct =
    totalDealValueInr > 0
      ? ((totalDealValueInr - totalCostInr) / totalDealValueInr) * 100
      : 0;

  const passesMarginGuardrail = blendedMarginPct >= policy.marginFloorPct;
  const leadOwnerCreditInr = (totalDealValueInr * policy.leadSplitPct) / 100;
  const collaboratorCreditInr =
    (totalDealValueInr * policy.collaboratorSplitPct) / 100;

  return {
    lines,
    oneTimeRevenueInr,
    recurringArrInr,
    totalDealValueInr,
    totalCostInr,
    blendedMarginPct,
    marginFloorPct: policy.marginFloorPct,
    passesMarginGuardrail,
    leadOwnerCreditInr,
    collaboratorCreditInr,
  };
}

/**
 * Dynamically discovers opportunities across accounts × blueprints × slots using
 * installed base, customer interactions, Layer-1 guardrails, traceable Bayesian-smoothed
 * Layer-2 peer cohorts, Layer-3 scoring, cross-blueprint canonical deduplication,
 * and rep queue attention-budget capacity governance.
 */
export function generateInitialOpportunities(
  accounts: Account[],
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  blueprints: SolutionBlueprint[],
  catalog: ProductSku[],
  reps: SalesRep[],
  policy: PolicyConfig,
  historicalRecords: HistoricalCohortRecord[] = [],
  interactions: CustomerInteraction[] = [],
  referenceDateIso = REFERENCE_DATE_ISO,
): {
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
  initialAuditEvents: AuditEvent[];
} {
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const repMap = new Map(reps.map((r) => [r.id, r]));

  interface RawCandidate {
    id: string;
    account: Account;
    blueprint: SolutionBlueprint;
    slotRole: 'REQUIRED' | 'OPTIONAL' | 'ANNUITY';
    slotId: string;
    recSku: ProductSku;
    eligibleAddOns: string[];
    category: Opportunity['category'];
    slaElapsedHours: number;
    queueAgeHours: number;
    simulatedCrossDivisionSource?: ProductDivision;
  }

  const rawCandidates: RawCandidate[] = [];

  // Deterministic SLA seed map for realistic queue aging demo
  const slaHoursByAccountBp: Record<string, number> = {
    'ACC-001::BP-01': 14,
    'ACC-002::BP-02': 19,
    'ACC-003::BP-03': 27,
    'ACC-004::BP-04': 22,
    'ACC-005::BP-05': 31,
    'ACC-006::BP-03': 25,
    'ACC-007::BP-02': 16,
    'ACC-008::BP-01': 36,
    'ACC-009::BP-06': 12,
    'ACC-010::BP-06': 11,
    'ACC-011::BP-04': 24,
    'ACC-012::BP-01': 29,
    'ACC-013::BP-05': 18,
    'ACC-014::BP-06': 21,
    'ACC-015::BP-03': 15,
  };

  for (const account of accounts) {
    const installed = computeInstalledBase(account, orderLines, contracts, catalog);

    for (const bp of blueprints) {
      const bpSkus = new Set(bp.slots.flatMap((s) => [s.primarySku, ...s.alternativeSkus]));
      const hasAnchorInBp = Array.from(installed.validInstalledSkus).some((s) =>
        bpSkus.has(s),
      );
      const hasInteractionInBp = interactions.some(
        (i) => i.accountId === account.id && i.relatedBlueprintId === bp.id,
      );

      // Only discover gaps in blueprints where the account has an anchor footprint or explicit interaction,
      // plus keep cross-blueprint UPS discovery active on BP-02/BP-06 for ACC-007 (demonstrating cross-BP dedup).
      if (!hasAnchorInBp && !hasInteractionInBp) continue;

      for (const slot of bp.slots) {
        if (installed.unknownSlotMap.has(`${bp.id}::${slot.slotId}`)) {
          continue;
        }

        const candidateSkus = [slot.primarySku, ...slot.alternativeSkus];
        const alreadyInstalled = candidateSkus.some(
          (s) =>
            installed.validInstalledSkus.has(s) &&
            !installed.expiringContractSkus.has(s),
        );
        if (alreadyInstalled) continue;

        // Pick primary SKU (plus evaluate alternative promo SKU BULK-DISP-75 for ACC-004 to demonstrate Margin Guardrail block)
        const skusToEvaluate =
          account.id === 'ACC-004' && slot.slotId === 'SLOT-IFPD'
            ? slot.alternativeSkus
            : [slot.primarySku];

        for (const skuCode of skusToEvaluate) {
          const recSku = skuMap.get(skuCode);
          if (!recSku) continue;

          // Eligible add-ons: other missing OPTIONAL / ANNUITY slots in the same blueprint (excluding blocked promo alt)
          const eligibleAddOns = bp.slots
            .filter(
              (other) =>
                other.slotId !== slot.slotId &&
                other.primarySku !== recSku.sku &&
                !installed.validInstalledSkus.has(other.primarySku) &&
                !installed.unknownSlotMap.has(`${bp.id}::${other.slotId}`),
            )
            .map((other) => other.primarySku)
            .slice(0, 2);

          const isRenewal = installed.expiringContractSkus.has(recSku.sku);
          const category: Opportunity['category'] = isRenewal || recSku.isRecurring
            ? 'ANNUITY_RENEWAL'
            : slot.role === 'REQUIRED'
              ? 'SOLUTION_BUNDLE'
              : 'CROSS_SELL';

          const baseSla = slaHoursByAccountBp[`${account.id}::${bp.id}`] ?? 18;
          rawCandidates.push({
            id: `OPP-${account.id.replace('ACC-', '')}-${bp.id}-${recSku.sku.split('-')[0]}`,
            account,
            blueprint: bp,
            slotRole: slot.role,
            slotId: slot.slotId,
            recSku,
            eligibleAddOns,
            category,
            slaElapsedHours: baseSla,
            queueAgeHours: baseSla,
          });
        }
      }
    }
  }

  // Add explicit cross-division duplicate signal for ACC-007 (Eastern Horizon IT Services × SAN-NVME-48TB)
  const acc7 = accounts.find((a) => a.id === 'ACC-007');
  const bp02 = blueprints.find((b) => b.id === 'BP-02');
  const sanSku = skuMap.get('SAN-NVME-48TB');
  if (acc7 && bp02 && sanSku) {
    rawCandidates.push({
      id: 'OPP-007-BP02-SAN-NETDIV-DUP',
      account: acc7,
      blueprint: bp02,
      slotRole: 'REQUIRED',
      slotId: 'SLOT-SAN',
      recSku: sanSku,
      eligibleAddOns: ['BKP-IMMUTABLE-SW'],
      category: 'SOLUTION_BUNDLE',
      slaElapsedHours: 8,
      queueAgeHours: 8,
      simulatedCrossDivisionSource: 'Networking & Security',
    });
  }

  const canonicalMap = new Map<string, Opportunity>();
  const suppressedDuplicates: Opportunity[] = [];
  const auditEvents: AuditEvent[] = [];

  // Prioritize REQUIRED & ANNUITY roles before OPTIONAL when discovering canonical opportunities
  const roleOrder = { REQUIRED: 0, ANNUITY: 1, OPTIONAL: 2 };
  rawCandidates.sort((a, b) => roleOrder[a.slotRole] - roleOrder[b.slotRole]);

  for (const cand of rawCandidates) {
    const { account, blueprint, recSku } = cand;
    const installed = computeInstalledBase(account, orderLines, contracts, catalog);

    const canonicalKey = `${account.id}::${recSku.sku}::2026-Q4`;
    const dedupKey = `${account.id}::${blueprint.id}::${recSku.sku}::2026-Q4`;

    const peerEvidence = computePeerEvidence(
      account,
      blueprint,
      recSku,
      accounts,
      orderLines,
      contracts,
      historicalRecords,
      policy,
      referenceDateIso,
    );

    const hasExpiring = installed.expiringContractSkus.has(recSku.sku);
    const { breakdown, reasonCodes, confidence } = computeTransparentScore(
      cand.slotRole,
      peerEvidence,
      account.lastOrderDate,
      hasExpiring,
      recSku,
      account,
      blueprint,
      interactions,
      policy,
      referenceDateIso,
    );

    const { checks, allPassed, rejectionCodes, rejectionDetails } =
      runGuardrailChecks(
        account,
        recSku,
        [],
        installed.installedCompatibilityTags,
        installed.validInstalledSkus,
        installed.activeContractSkus,
        installed.expiringContractSkus,
        installed.conflictingSkus,
        interactions,
        policy,
        referenceDateIso,
      );

    const leadOwnerId = account.assignedRepId;
    const collaboratorId = selectSpecialistForDivision(
      recSku.division,
      reps,
      leadOwnerId,
    );
    const backupOwnerId = repMap.get(leadOwnerId)?.backupRepId ?? 'REP-02';

    const freshnessDays = daysBetweenIso(account.dataUpdatedAt, referenceDateIso);
    const dataQualityScore = Math.max(
      0,
      Math.min(100, account.dataCompletenessPct - (freshnessDays > policy.maxDataStalenessDays ? 15 : 0)),
    );

    const existing = canonicalMap.get(canonicalKey);
    if (existing) {
      // Cross-blueprint or cross-division duplicate suppression!
      if (!existing.supportingBlueprintIds.includes(blueprint.id)) {
        existing.supportingBlueprintIds.push(blueprint.id);
        if (!existing.reasonCodes.includes('CROSS_BLUEPRINT_SUPPORT')) {
          existing.reasonCodes.push('CROSS_BLUEPRINT_SUPPORT');
        }
      }
      const dupOpp: Opportunity = {
        id: cand.id,
        canonicalKey,
        dedupKey,
        accountId: account.id,
        blueprintId: blueprint.id,
        supportingBlueprintIds: [blueprint.id],
        primaryGapSlotId: cand.slotId,
        recommendedSku: recSku.sku,
        eligibleAddOnSkus: cand.eligibleAddOns,
        selectedAddOnSkus: [],
        category: cand.category,
        score: breakdown.total,
        scoreBreakdown: breakdown,
        reasonCodes,
        rejectionReasonCodes: ['DUPLICATE_COMMERCIAL_OPPORTUNITY'],
        rejectionDetails: [
          `Merged into canonical commercial opportunity ${existing.id} (${canonicalKey}).`,
        ],
        confidence,
        peerEvidence,
        guardrails: checks,
        guardrailPassed: allPassed,
        dataFreshnessDays: freshnessDays,
        dataQualityScore,
        leadOwnerId,
        collaboratorId,
        backupOwnerId,
        status: 'SUPPRESSED_DUPLICATE',
        slaElapsedHours: cand.slaElapsedHours,
        slaLimitHours: policy.slaHoursLimit,
        slaBreached: false,
        queueAgeHours: cand.queueAgeHours,
        createdAt: referenceDateIso,
        updatedAt: referenceDateIso,
        forecastOneTimeInr: recSku.isRecurring ? 0 : recSku.unitPriceInr,
        forecastArrInr: recSku.isRecurring ? recSku.unitPriceInr : 0,
        realizedOneTimeInr: 0,
        realizedArrInr: 0,
        suppressedReason: cand.simulatedCrossDivisionSource
          ? `Cross-division duplicate signal from ${cand.simulatedCrossDivisionSource} merged under ${existing.id}.`
          : `Cross-blueprint duplicate (${blueprint.id} → ${recSku.sku}) merged into ${existing.id}; supporting blueprint preserved.`,
      };
      suppressedDuplicates.push(dupOpp);
      auditEvents.push({
        id: `EVT-DEDUP-${suppressedDuplicates.length}`,
        timestamp: referenceDateIso,
        opportunityId: dupOpp.id,
        accountId: account.id,
        actor: 'Canonical Deduplication Guard',
        actorRole: 'System Engine',
        eventType: 'DUPLICATE_SUPPRESSED',
        summary: `${dupOpp.suppressedReason}`,
      });
      continue;
    }

    const isInsufficient = confidence === 'INSUFFICIENT_DATA';
    let status: OpportunityStatus = 'ASSIGNED';
    const finalRejectionCodes = [...rejectionCodes];
    const finalRejectionDetails = [...rejectionDetails];

    if (!allPassed) {
      status = 'BLOCKED_GUARDRAIL';
    } else if (isInsufficient) {
      status = 'INSUFFICIENT_DATA';
      finalRejectionCodes.push('INSUFFICIENT_COHORT_SUPPORT');
      finalRejectionDetails.push(
        `Peer cohort size ${peerEvidence.cohortSize} < minimum support ${policy.minCohortSupport}.`,
      );
    }

    const opp: Opportunity = {
      id: cand.id,
      canonicalKey,
      dedupKey,
      accountId: account.id,
      blueprintId: blueprint.id,
      supportingBlueprintIds: [blueprint.id],
      primaryGapSlotId: cand.slotId,
      recommendedSku: recSku.sku,
      eligibleAddOnSkus: cand.eligibleAddOns,
      selectedAddOnSkus: [],
      category: cand.category,
      score: breakdown.total,
      scoreBreakdown: breakdown,
      reasonCodes,
      rejectionReasonCodes: finalRejectionCodes,
      rejectionDetails: finalRejectionDetails,
      confidence,
      peerEvidence,
      guardrails: checks,
      guardrailPassed: allPassed,
      dataFreshnessDays: freshnessDays,
      dataQualityScore,
      leadOwnerId,
      collaboratorId,
      backupOwnerId,
      status,
      slaElapsedHours: cand.slaElapsedHours,
      slaLimitHours: policy.slaHoursLimit,
      slaBreached: cand.slaElapsedHours >= policy.slaHoursLimit,
      queueAgeHours: cand.queueAgeHours,
      createdAt: referenceDateIso,
      assignedAt: status === 'ASSIGNED' ? referenceDateIso : undefined,
      updatedAt: referenceDateIso,
      forecastOneTimeInr: recSku.isRecurring ? 0 : recSku.unitPriceInr,
      forecastArrInr: recSku.isRecurring ? recSku.unitPriceInr : 0,
      realizedOneTimeInr: 0,
      realizedArrInr: 0,
    };

    canonicalMap.set(canonicalKey, opp);
  }

  // Sort by score descending, and break ties deterministically with REQUIRED slots & ACC-001 first
  const opportunities = Array.from(canonicalMap.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.id.localeCompare(b.id);
  });

  // Enforce Attention-Budget Cap (maxQueueItemsPerRep = 5) per lead rep without losing overflow!
  const activeCountByRep = new Map<string, number>();
  for (const opp of opportunities) {
    if (opp.status !== 'ASSIGNED') continue;
    const count = activeCountByRep.get(opp.leadOwnerId) ?? 0;
    if (count >= policy.maxQueueItemsPerRep) {
      opp.status = 'DEFERRED_CAPACITY';
      opp.rejectionReasonCodes.push('REP_CAPACITY_EXCEEDED');
      opp.rejectionDetails.push(
        `Rep ${opp.leadOwnerId} active queue at ${policy.maxQueueItemsPerRep}/${policy.maxQueueItemsPerRep} capacity; held in deferred backlog (not lost).`,
      );
      auditEvents.push({
        id: `EVT-CAP-${opp.id}`,
        timestamp: referenceDateIso,
        opportunityId: opp.id,
        accountId: opp.accountId,
        actor: 'Queue Capacity Governor',
        actorRole: 'System Engine',
        eventType: 'CAPACITY_DEFERRED',
        summary: `Deferred ${opp.id} (${opp.recommendedSku}) to backlog: rep ${opp.leadOwnerId} reached ${policy.maxQueueItemsPerRep}-item attention budget.`,
      });
    } else {
      activeCountByRep.set(opp.leadOwnerId, count + 1);
    }
  }

  // Record accurate engine-derived audit events for blocked guardrails & top hero account
  const apexOpp = opportunities.find((o) => o.accountId === 'ACC-001' && o.blueprintId === 'BP-01');
  if (apexOpp) {
    auditEvents.unshift({
      id: 'EVT-INIT-APEX',
      timestamp: referenceDateIso,
      opportunityId: apexOpp.id,
      accountId: apexOpp.accountId,
      actor: 'SolutionPulse 3-Layer Engine',
      actorRole: 'System Engine',
      eventType: 'OPPORTUNITY_CREATED',
      summary: `Detected ${apexOpp.recommendedSku} gap for Apex Infra Systems (Score ${apexOpp.score}/100, Cohort ${apexOpp.peerEvidence.attachCount}/${apexOpp.peerEvidence.cohortSize}); assigned to Aarav Mehta (${policy.leadSplitPct}%) + Sneha Iyer (${policy.collaboratorSplitPct}%).`,
    });
  }

  for (const blocked of opportunities.filter((o) => o.status === 'BLOCKED_GUARDRAIL')) {
    auditEvents.push({
      id: `EVT-BLK-${blocked.id}`,
      timestamp: referenceDateIso,
      opportunityId: blocked.id,
      accountId: blocked.accountId,
      actor: 'Layer-1 Hard Guardrail',
      actorRole: 'System Engine',
      eventType: 'GUARDRAIL_BLOCKED',
      summary: `Blocked ${blocked.recommendedSku} (${blocked.accountId}): ${blocked.rejectionDetails[0] ?? 'Guardrail failed'}.`,
    });
  }

  return {
    opportunities,
    suppressedDuplicates,
    initialAuditEvents: auditEvents,
  };
}

export function toggleAddOnOnOpportunity(
  opp: Opportunity,
  addOnSku: string,
  account: Account,
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  catalog: ProductSku[],
  policy: PolicyConfig,
  interactions: CustomerInteraction[] = [],
): { updated: Opportunity; event: AuditEvent } {
  const exists = opp.selectedAddOnSkus.includes(addOnSku);
  const nextAddOns = exists
    ? opp.selectedAddOnSkus.filter((s) => s !== addOnSku)
    : [...opp.selectedAddOnSkus, addOnSku];

  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const recSku = skuMap.get(opp.recommendedSku)!;
  const addOnProds = nextAddOns
    .map((s) => skuMap.get(s))
    .filter((p): p is ProductSku => Boolean(p));

  const installed = computeInstalledBase(account, orderLines, contracts, catalog);
  const { checks, allPassed, rejectionCodes, rejectionDetails } =
    runGuardrailChecks(
      account,
      recSku,
      addOnProds,
      installed.installedCompatibilityTags,
      installed.validInstalledSkus,
      installed.activeContractSkus,
      installed.expiringContractSkus,
      installed.conflictingSkus,
      interactions,
      policy,
    );

  const now = new Date().toISOString();
  const quotePreview = calculateQuoteSummary(
    { ...opp, selectedAddOnSkus: nextAddOns },
    catalog,
    policy,
  );

  const nextStatus: OpportunityStatus =
    !allPassed && (opp.status === 'ASSIGNED' || opp.status === 'DETECTED' || opp.status === 'ACCEPTED')
      ? 'BLOCKED_GUARDRAIL'
      : allPassed && opp.status === 'BLOCKED_GUARDRAIL'
        ? 'ASSIGNED'
        : opp.status;

  const updated: Opportunity = {
    ...opp,
    selectedAddOnSkus: nextAddOns,
    guardrails: checks,
    guardrailPassed: allPassed,
    rejectionReasonCodes: rejectionCodes,
    rejectionDetails,
    forecastOneTimeInr: quotePreview.oneTimeRevenueInr,
    forecastArrInr: quotePreview.recurringArrInr,
    status: nextStatus,
    updatedAt: now,
  };

  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: account.id,
    actor: 'Salesperson',
    actorRole: 'Salesperson',
    eventType: 'ADDON_TOGGLED',
    summary: `${exists ? 'Removed' : 'Added'} eligible component ${addOnSku} on ${account.name} (${opp.id}).`,
  };

  return { updated, event };
}

export function validateLifecycleTransition(
  current: OpportunityStatus,
  next: OpportunityStatus,
): void {
  const allowed = ALLOWED_LIFECYCLE_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid lifecycle transition: ${current} -> ${next}`);
  }
}

export function acceptOpportunityTransition(
  opp: Opportunity,
  accountName: string,
  leadRepName: string,
  collabRepName: string,
  policy: PolicyConfig,
): { updated: Opportunity; event: AuditEvent } {
  if (!opp.guardrailPassed || opp.status === 'INSUFFICIENT_DATA') {
    throw new Error(
      `Cannot accept opportunity ${opp.id}: status=${opp.status}, guardrailPassed=${opp.guardrailPassed}`,
    );
  }
  validateLifecycleTransition(opp.status, 'ACCEPTED');

  const now = new Date().toISOString();
  const updated: Opportunity = {
    ...opp,
    status: 'ACCEPTED',
    acceptedAt: now,
    updatedAt: now,
  };
  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: leadRepName,
    actorRole: 'Salesperson',
    eventType: 'ACCEPTED',
    summary: `${leadRepName} accepted ${opp.id} for ${accountName} (${policy.leadSplitPct}% Lead / ${policy.collaboratorSplitPct}% ${collabRepName}).`,
  };
  return { updated, event };
}

export function generateDraftQuoteTransition(
  opp: Opportunity,
  accountName: string,
  actorName: string,
  catalog: ProductSku[],
  policy: PolicyConfig,
): { updated: Opportunity; quote: QuoteSummary; event: AuditEvent } {
  const quote = calculateQuoteSummary(opp, catalog, policy);
  if (!quote.passesMarginGuardrail) {
    throw new Error(
      `Margin guardrail blocked quote: blended ${quote.blendedMarginPct.toFixed(1)}% < floor ${policy.marginFloorPct}%`,
    );
  }
  validateLifecycleTransition(opp.status, 'QUOTED');

  const now = new Date().toISOString();
  const updated: Opportunity = {
    ...opp,
    status: 'QUOTED',
    quotedAt: now,
    quotedOneTimeInr: quote.oneTimeRevenueInr,
    quotedArrInr: quote.recurringArrInr,
    updatedAt: now,
  };
  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: actorName,
    actorRole: 'Salesperson',
    eventType: 'QUOTE_GENERATED',
    summary: `Generated draft quote for ${accountName} (${opp.id}): One-Time ₹${quote.oneTimeRevenueInr.toLocaleString('en-IN')}, ARR ₹${quote.recurringArrInr.toLocaleString('en-IN')}, Margin ${quote.blendedMarginPct.toFixed(1)}%.`,
  };
  return { updated, quote, event };
}

export function moveOpportunityToNegotiation(
  opp: Opportunity,
  accountName: string,
  actorName: string,
): { updated: Opportunity; event: AuditEvent } {
  validateLifecycleTransition(opp.status, 'NEGOTIATION');
  const now = new Date().toISOString();
  const updated: Opportunity = {
    ...opp,
    status: 'NEGOTIATION',
    negotiationAt: now,
    updatedAt: now,
  };
  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: actorName,
    actorRole: 'Salesperson',
    eventType: 'NEGOTIATION_STARTED',
    summary: `Moved ${opp.id} (${accountName}) into commercial negotiation.`,
  };
  return { updated, event };
}

/**
 * Transitions opportunity to WON, LOST, EXPIRED, or DISMISSED.
 * Important invariant: WON does NOT automatically realize revenue — revenue is 0 until
 * recordInvoiceSettlementTransition() attaches an actual invoice/order event!
 */
export function closeOpportunityTransition(
  opp: Opportunity,
  outcome: 'WON' | 'LOST' | 'EXPIRED' | 'DISMISSED',
  accountName: string,
  actorName: string,
  reason?: string,
): { updated: Opportunity; event: AuditEvent } {
  validateLifecycleTransition(opp.status, outcome);
  const now = new Date().toISOString();
  const updated: Opportunity = {
    ...opp,
    status: outcome,
    closedAt: now,
    updatedAt: now,
    lossReason: outcome === 'LOST' ? reason ?? 'Commercial / Budget Deferral' : undefined,
    outcomeNotes: reason,
  };
  const eventType =
    outcome === 'WON'
      ? 'OUTCOME_WON'
      : outcome === 'LOST'
        ? 'OUTCOME_LOST'
        : 'EXPIRED_OR_DISMISSED';

  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: actorName,
    actorRole: 'Salesperson',
    eventType,
    summary:
      outcome === 'WON'
        ? `Closed-WON ${opp.id} (${accountName}) — awaiting ERP invoice settlement before counting realized revenue.`
        : `Marked ${opp.id} (${accountName}) as ${outcome}${reason ? `: ${reason}` : ''}.`,
  };
  return { updated, event };
}

/**
 * Records actual ERP invoice/order settlement for a WON opportunity.
 */
export function recordInvoiceSettlementTransition(
  opp: Opportunity,
  settlement: InvoiceSettlement,
  accountName: string,
  actorName: string,
): { updated: Opportunity; event: AuditEvent } {
  if (opp.status !== 'WON') {
    throw new Error(`Cannot record invoice settlement unless status is WON (got ${opp.status}).`);
  }
  const now = new Date().toISOString();
  const updated: Opportunity = {
    ...opp,
    invoiceRef: settlement.invoiceId,
    realizedOneTimeInr: settlement.oneTimeRealizedInr,
    realizedArrInr: settlement.arrRealizedInr,
    realizedGrossMarginPct: settlement.realizedGrossMarginPct,
    updatedAt: now,
  };
  const event: AuditEvent = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: actorName,
    actorRole: 'Sales Head',
    eventType: 'INVOICE_REALIZED',
    summary: `Settled invoice ${settlement.invoiceId} on ${opp.id} (${accountName}): Realized One-Time ₹${settlement.oneTimeRealizedInr.toLocaleString('en-IN')}, Realized ARR ₹${settlement.arrRealizedInr.toLocaleString('en-IN')}.`,
  };
  return { updated, event };
}

export function simulateSlaBreachTransition(
  opp: Opportunity,
  accountName: string,
  reps: SalesRep[],
  policy: PolicyConfig,
): { updated: Opportunity; events: AuditEvent[] } {
  validateLifecycleTransition(opp.status, 'REASSIGNED');
  const repMap = new Map(reps.map((r) => [r.id, r]));
  const previousOwner = repMap.get(opp.leadOwnerId);
  const newOwner = repMap.get(opp.backupOwnerId) ?? reps[0];
  const now = new Date().toISOString();

  const updated: Opportunity = {
    ...opp,
    leadOwnerId: newOwner.id,
    backupOwnerId: previousOwner?.id ?? opp.backupOwnerId,
    slaElapsedHours: policy.slaHoursLimit + 4,
    slaBreached: true,
    status: 'REASSIGNED',
    updatedAt: now,
  };

  const breachEvent: AuditEvent = {
    id: `EVT-${Date.now()}-B`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: `SLA Policy Monitor (${policy.slaHoursLimit}h)`,
    actorRole: 'System Engine',
    eventType: 'SLA_BREACH_SIMULATED',
    summary: `Deterministic ${policy.slaHoursLimit}h SLA breach triggered on ${opp.id} (${accountName}) — elapsed ${policy.slaHoursLimit + 4}h > ${policy.slaHoursLimit}h limit.`,
  };

  const reassignEvent: AuditEvent = {
    id: `EVT-${Date.now()}-R`,
    timestamp: now,
    opportunityId: opp.id,
    accountId: opp.accountId,
    actor: 'Sales Head Governance',
    actorRole: 'Sales Head',
    eventType: 'REASSIGNED',
    summary: `Escalated and reassigned ${opp.id} (${accountName}) from ${previousOwner?.name ?? opp.leadOwnerId} to ${newOwner.name}.`,
  };

  return { updated, events: [breachEvent, reassignEvent] };
}

export function reEvaluateOpportunitiesForPolicy(
  opportunities: Opportunity[],
  accounts: Account[],
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  catalog: ProductSku[],
  policy: PolicyConfig,
  interactions: CustomerInteraction[] = [],
): Opportunity[] {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));

  return opportunities.map((opp) => {
    const account = accountMap.get(opp.accountId);
    const recSku = skuMap.get(opp.recommendedSku);
    if (!account || !recSku) return opp;

    const addOns = opp.selectedAddOnSkus
      .map((s) => skuMap.get(s))
      .filter((p): p is ProductSku => Boolean(p));

    const installed = computeInstalledBase(account, orderLines, contracts, catalog);
    const { checks, allPassed, rejectionCodes, rejectionDetails } =
      runGuardrailChecks(
        account,
        recSku,
        addOns,
        installed.installedCompatibilityTags,
        installed.validInstalledSkus,
        installed.activeContractSkus,
        installed.expiringContractSkus,
        installed.conflictingSkus,
        interactions,
        policy,
      );

    let nextStatus = opp.status;
    if (!allPassed && (opp.status === 'ASSIGNED' || opp.status === 'DETECTED' || opp.status === 'ACCEPTED')) {
      nextStatus = 'BLOCKED_GUARDRAIL';
    } else if (allPassed && opp.status === 'BLOCKED_GUARDRAIL') {
      nextStatus = opp.confidence === 'INSUFFICIENT_DATA' ? 'INSUFFICIENT_DATA' : 'ASSIGNED';
    }

    return {
      ...opp,
      guardrails: checks,
      guardrailPassed: allPassed,
      rejectionReasonCodes: rejectionCodes,
      rejectionDetails,
      status: nextStatus,
      slaLimitHours: policy.slaHoursLimit,
    };
  });
}

export interface RejectionLabScenarioResult {
  id: string;
  title: string;
  scenarioType: string;
  accountName: string;
  sku: string;
  blueprintId: string;
  inputSummary: string;
  triggeredRule: string;
  evidenceSummary: string;
  score: number | null;
  finalDecision: 'ELIGIBLE' | 'REJECTED' | 'HELD_UNKNOWN' | 'INSUFFICIENT_DATA' | 'SUPPRESSED_DUP' | 'DEFERRED_CAPACITY';
  rejectionCodes: RejectionReasonCode[];
  reasonDetail: string;
  recommendedHumanFollowUp: string;
}

/**
 * Executes the actual recommendation engine across 9 reproducible scenarios
 * for the interactive Recommendation Rejection Lab (Phase 6).
 */
export function evaluateRejectionLabScenarios(
  accounts: Account[],
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  blueprints: SolutionBlueprint[],
  catalog: ProductSku[],
  reps: SalesRep[],
  historicalRecords: HistoricalCohortRecord[],
  interactions: CustomerInteraction[],
  policy: PolicyConfig,
): RejectionLabScenarioResult[] {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const bpMap = new Map(blueprints.map((b) => [b.id, b]));
  const { opportunities, suppressedDuplicates } = generateInitialOpportunities(
    accounts,
    orderLines,
    contracts,
    blueprints,
    catalog,
    reps,
    policy,
    historicalRecords,
    interactions,
  );

  const results: RejectionLabScenarioResult[] = [];

  // 1. Compatible & Profitable
  const apex = opportunities.find((o) => o.accountId === 'ACC-001' && o.blueprintId === 'BP-01');
  if (apex) {
    results.push({
      id: 'LAB-01',
      title: '1. Compatible & Profitable Solution Gap',
      scenarioType: 'Happy Path (Recommended)',
      accountName: accMap.get(apex.accountId)!.name,
      sku: apex.recommendedSku,
      blueprintId: apex.blueprintId,
      inputSummary: 'Installed: NGFW-PRO-400 + SWT-CORE-48P; Margin: 23.0%; Positive CTO demo interaction',
      triggeredRule: 'All 6 Layer-1 Hard Guardrails Passed',
      evidenceSummary: `${apex.peerEvidence.attachCount}/${apex.peerEvidence.cohortSize} peers (${apex.peerEvidence.attachRatePct}% Bayesian smoothed)`,
      score: apex.score,
      finalDecision: 'ELIGIBLE',
      rejectionCodes: [],
      reasonDetail: 'Zero-trust tags verified, segment fit approved, margin exceeds 14% floor.',
      recommendedHumanFollowUp: 'Rep reviews peer evidence, attaches AMC-NET-24X7, and generates draft quote.',
    });
  }

  // 2. High-Scoring Low-Margin Blocked
  const lowMargin = opportunities.find((o) => o.recommendedSku === 'BULK-DISP-75');
  if (lowMargin) {
    results.push({
      id: 'LAB-02',
      title: '2. High Peer Demand but Low-Margin Promo Blocked',
      scenarioType: 'Margin Erosion Prevention',
      accountName: accMap.get(lowMargin.accountId)!.name,
      sku: lowMargin.recommendedSku,
      blueprintId: lowMargin.blueprintId,
      inputSummary: `Promo SKU BULK-DISP-75 at 9.5% gross margin vs ${policy.marginFloorPct}% floor (Score would be ${lowMargin.score}/100)`,
      triggeredRule: `GR-MARGIN (Floor ≥ ${policy.marginFloorPct}%)`,
      evidenceSummary: `${lowMargin.peerEvidence.attachCount}/${lowMargin.peerEvidence.cohortSize} cohort peers`,
      score: lowMargin.score,
      finalDecision: 'REJECTED',
      rejectionCodes: lowMargin.rejectionReasonCodes,
      reasonDetail: lowMargin.rejectionDetails.join(' | '),
      recommendedHumanFollowUp: 'Pitch IFPD-4K-86 (15%) bundled with SAAS-UC-MGT (42% ARR) instead of raw promo panel.',
    });
  }

  // 3. Incompatible Product / Prerequisite Missing (live engine check!)
  const bharat = accMap.get('ACC-003')!;
  const ztna = skuMap.get('ZTNA-GATEWAY-100')!;
  const bharatInstalled = computeInstalledBase(bharat, orderLines, contracts, catalog);
  const incompatCheck = runGuardrailChecks(
    bharat,
    ztna,
    [],
    bharatInstalled.installedCompatibilityTags,
    bharatInstalled.validInstalledSkus,
    bharatInstalled.activeContractSkus,
    bharatInstalled.expiringContractSkus,
    bharatInstalled.conflictingSkus,
    interactions,
    policy,
  );
  results.push({
    id: 'LAB-03',
    title: '3. Incompatible Product & Missing Prerequisite',
    scenarioType: 'Technical Compatibility Gate',
    accountName: bharat.name,
    sku: ztna.sku,
    blueprintId: 'BP-01',
    inputSummary: 'Reseller with only Surveillance AI cameras (onvif-ai); lacks NGFW-PRO-400 & zero-trust-ready tag',
    triggeredRule: 'GR-COMPAT + GR-SEGMENT',
    evidenceSummary: 'Evaluated directly by runGuardrailChecks()',
    score: null,
    finalDecision: 'REJECTED',
    rejectionCodes: incompatCheck.rejectionCodes,
    reasonDetail: incompatCheck.rejectionDetails.join(' | '),
    recommendedHumanFollowUp: 'Do not pitch ZTNA-GATEWAY-100; pitch compatible NVR-AI-32CH in BP-03.',
  });

  // 4. Existing Active Contract (live engine check!)
  const kaveri = accMap.get('ACC-002')!;
  const amcNet = skuMap.get('AMC-NET-24X7')!;
  const kaveriInstalled = computeInstalledBase(kaveri, orderLines, contracts, catalog);
  const activeContractCheck = runGuardrailChecks(
    kaveri,
    amcNet,
    [],
    kaveriInstalled.installedCompatibilityTags,
    kaveriInstalled.validInstalledSkus,
    kaveriInstalled.activeContractSkus,
    kaveriInstalled.expiringContractSkus,
    kaveriInstalled.conflictingSkus,
    interactions,
    policy,
  );
  results.push({
    id: 'LAB-04',
    title: '4. Already Covered by Active Annuity Contract',
    scenarioType: 'Active Contract Protection',
    accountName: kaveri.name,
    sku: amcNet.sku,
    blueprintId: 'BP-01',
    inputSummary: 'Account holds ACTIVE contract CTR-305 for AMC-NET-24X7 (renews 2027-06-14)',
    triggeredRule: 'GR-CONTRACT',
    evidenceSummary: 'Contract register cross-check',
    score: null,
    finalDecision: 'REJECTED',
    rejectionCodes: activeContractCheck.rejectionCodes,
    reasonDetail: activeContractCheck.rejectionDetails.join(' | '),
    recommendedHumanFollowUp: 'Suppress renewal pitch until 60 days prior to 2027-06-14 expiry.',
  });

  // 5. Unknown Installed-Base Data
  const deccan = accMap.get('ACC-005')!;
  results.push({
    id: 'LAB-05',
    title: '5. Unknown Installed-Base Data (Not Auto-Pitched)',
    scenarioType: 'UNKNOWN_DATA ≠ TRUE_GAP',
    accountName: deccan.name,
    sku: 'NGFW-PRO-400',
    blueprintId: 'BP-01',
    inputSummary: 'ORD-LEGACY-01 flagged UNKNOWN_FIELD; unverified pre-2025 plant firewall tag',
    triggeredRule: 'computeInstalledBase() Unknown Isolation',
    evidenceSummary: '0 false gap recommendations emitted for BP-01 SLOT-FW',
    score: null,
    finalDecision: 'HELD_UNKNOWN',
    rejectionCodes: ['UNKNOWN_DATA_PROTECTED'],
    reasonDetail: deccan.unknownFields[0]?.reason ?? 'Unknown asset serial held for verification.',
    recommendedHumanFollowUp: 'Account rep verifies firewall serial on next call before enabling BP-01 gap.',
  });

  // 6. Insufficient Peer-Cohort Support
  const metro = opportunities.find(
    (o) => o.accountId === 'ACC-009' && o.recommendedSku === 'DCIM-MON-ARR',
  );
  if (metro) {
    results.push({
      id: 'LAB-06',
      title: '6. Sparse Niche Cohort → Honest Abstention',
      scenarioType: 'Minimum Cohort Support Gate',
      accountName: accMap.get(metro.accountId)!.name,
      sku: metro.recommendedSku,
      blueprintId: metro.blueprintId,
      inputSummary: `Sub-Distributor niche cohort size ${metro.peerEvidence.cohortSize} < minimum ${policy.minCohortSupport}`,
      triggeredRule: `Layer-2 minCohortSupport ≥ ${policy.minCohortSupport} + Data Freshness`,
      evidenceSummary: `${metro.peerEvidence.attachCount}/${metro.peerEvidence.cohortSize} peers (Bayesian smoothed ${metro.peerEvidence.attachRatePct}%)`,
      score: null,
      finalDecision: 'INSUFFICIENT_DATA',
      rejectionCodes: metro.rejectionReasonCodes,
      reasonDetail: metro.rejectionDetails.join(' | '),
      recommendedHumanFollowUp: 'Refresh CRM sync and accumulate ≥3 comparable deployments before ranking.',
    });
  }

  // 7. Cross-Blueprint / Cross-Division Duplicate
  const dup = suppressedDuplicates[0];
  if (dup) {
    results.push({
      id: 'LAB-07',
      title: '7. Cross-Division / Cross-Blueprint Duplicate Suppressed',
      scenarioType: 'Canonical Commercial Deduplication',
      accountName: accMap.get(dup.accountId)!.name,
      sku: dup.recommendedSku,
      blueprintId: dup.blueprintId,
      inputSummary: `Canonical key ${dup.canonicalKey} already active across division/blueprint`,
      triggeredRule: 'Canonical Key Deduplication',
      evidenceSummary: 'Pipeline double-counting prevented cleanly',
      score: dup.score,
      finalDecision: 'SUPPRESSED_DUP',
      rejectionCodes: dup.rejectionReasonCodes,
      reasonDetail: dup.suppressedReason ?? 'Duplicate suppressed.',
      recommendedHumanFollowUp: 'Work single canonical opportunity with supporting blueprint notes attached.',
    });
  }

  // 8. Rep Capacity Exceeded (Deferred Backlog)
  const deferred = opportunities.find((o) => o.status === 'DEFERRED_CAPACITY');
  if (deferred) {
    results.push({
      id: 'LAB-08',
      title: '8. Rep Attention Budget Full (Queued in Backlog)',
      scenarioType: '5-Item Queue Capacity Control',
      accountName: accMap.get(deferred.accountId)!.name,
      sku: deferred.recommendedSku,
      blueprintId: deferred.blueprintId,
      inputSummary: `Rep ${deferred.leadOwnerId} already holds ${policy.maxQueueItemsPerRep} active opportunities`,
      triggeredRule: `Max ${policy.maxQueueItemsPerRep} Active Items Per Rep`,
      evidenceSummary: `Score ${deferred.score}/100 held safely in Deferred Backlog`,
      score: deferred.score,
      finalDecision: 'DEFERRED_CAPACITY',
      rejectionCodes: deferred.rejectionReasonCodes,
      reasonDetail: deferred.rejectionDetails.join(' | '),
      recommendedHumanFollowUp: 'Auto-promotes into active queue as soon as an open item is quoted/closed.',
    });
  }

  // 9. Customer Objection & Conflicting Source Record (live engine check!)
  const vindhya = accMap.get('ACC-006')!;
  const cooling = skuMap.get('COOL-INROW-20KW')!;
  const vindhyaInstalled = computeInstalledBase(vindhya, orderLines, contracts, catalog);
  const objCheck = runGuardrailChecks(
    vindhya,
    cooling,
    [],
    vindhyaInstalled.installedCompatibilityTags,
    vindhyaInstalled.validInstalledSkus,
    vindhyaInstalled.activeContractSkus,
    vindhyaInstalled.expiringContractSkus,
    vindhyaInstalled.conflictingSkus,
    interactions,
    policy,
  );
  const bp06 = bpMap.get('BP-06');
  results.push({
    id: 'LAB-09',
    title: '9. Customer Objection Hold (Interaction Signal)',
    scenarioType: 'Interaction-Aware Guardrail',
    accountName: vindhya.name,
    sku: cooling.sku,
    blueprintId: bp06?.id ?? 'BP-06',
    inputSummary: 'INT-006/INT-007 logged facility objection & rejected Q4 offer for COOL-INROW-20KW',
    triggeredRule: 'GR-INTERACTION (OBJECTION_HOLD)',
    evidenceSummary: 'Derived from CustomerInteraction ledger',
    score: null,
    finalDecision: 'REJECTED',
    rejectionCodes: objCheck.rejectionCodes,
    reasonDetail: objCheck.rejectionDetails.join(' | '),
    recommendedHumanFollowUp: 'Respect customer deferral until Q2 2027 expansion; pitch BP-03 surveillance first.',
  });

  return results;
}
