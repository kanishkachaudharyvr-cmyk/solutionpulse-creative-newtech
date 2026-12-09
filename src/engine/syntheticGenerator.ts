import {
  Account,
  ContractAnnuity,
  CustomerInteraction,
  CustomerSegment,
  OrderLine,
  ProductSku,
  SalesRep,
  SolutionBlueprint,
} from '../types/domain';
import { PRODUCT_CATALOG, SALES_REPS, SOLUTION_BLUEPRINTS } from '../data/seed';

/**
 * Deterministic seeded PRNG (Mulberry32) so synthetic scale benchmarks and tests
 * are 100% reproducible across runs and platforms.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEGMENTS: CustomerSegment[] = [
  'System Integrator',
  'Enterprise',
  'Reseller',
  'Sub-Distributor',
];
const INDUSTRIES = [
  'BFSI & FinTech',
  'Manufacturing & OT',
  'Smart Infrastructure',
  'Healthcare IT',
  'Organized Retail',
  'Commercial Reselling',
];
const REGIONS = ['West', 'South', 'North', 'East'];

/**
 * Expands the 6-blueprint prototype library to an 18-blueprint enterprise catalogue
 * for scale-benchmark experiments (Phase 8).
 */
export function buildExpanded18Blueprints(
  base6: SolutionBlueprint[] = SOLUTION_BLUEPRINTS,
): SolutionBlueprint[] {
  const expanded: SolutionBlueprint[] = [...base6];
  const variants = ['Branch-Tier', 'Campus-Scale'];
  for (const v of variants) {
    for (const bp of base6) {
      expanded.push({
        ...bp,
        id: `${bp.id}-${v === 'Branch-Tier' ? 'BR' : 'CM'}`,
        name: `${bp.name} (${v})`,
      });
    }
  }
  return expanded;
}

export interface GeneratedSyntheticDataset {
  accounts: Account[];
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  interactions: CustomerInteraction[];
  blueprints: SolutionBlueprint[];
  catalog: ProductSku[];
  reps: SalesRep[];
}

export function generateSyntheticScaleDataset(
  accountCount: number,
  blueprintCount: 6 | 18 = 6,
  seed = 20261212,
): GeneratedSyntheticDataset {
  const rng = createSeededRng(seed);
  const blueprints =
    blueprintCount === 18
      ? buildExpanded18Blueprints(SOLUTION_BLUEPRINTS)
      : SOLUTION_BLUEPRINTS;
  const catalog = PRODUCT_CATALOG;
  const leadReps = SALES_REPS.filter((r) => !r.isSpecialist);

  const accounts: Account[] = [];
  const orderLines: OrderLine[] = [];
  const contracts: ContractAnnuity[] = [];
  const interactions: CustomerInteraction[] = [];

  for (let i = 0; i < accountCount; i++) {
    const id = `GEN-ACC-${String(i + 1).padStart(5, '0')}`;
    const segment = SEGMENTS[i % SEGMENTS.length];
    const industry = INDUSTRIES[Math.floor(rng() * INDUSTRIES.length)];
    const region = REGIONS[i % REGIONS.length];
    const rep = leadReps[i % leadReps.length];

    // 10% subsidiary hierarchy links
    const parentId =
      i >= 10 && i % 10 === 0
        ? `GEN-ACC-${String(i - 9).padStart(5, '0')}`
        : undefined;

    // 6% unknown field cases, 4% stale sync cases
    const hasUnknown = rng() < 0.06;
    const isStale = rng() < 0.04;
    const dataUpdatedAt = isStale ? '2026-07-15' : '2026-12-03';
    const lastOrderDay = 1 + Math.floor(rng() * 28);
    const lastOrderDate = `2026-11-${String(lastOrderDay).padStart(2, '0')}`;

    const anchorBp = blueprints[i % 6];
    const firstSlot = anchorBp.slots[0];

    accounts.push({
      id,
      name: `Synthetic ${segment} #${i + 1}`,
      parentId,
      segment,
      industry,
      region,
      annualSpendInr: 1500000 + Math.floor(rng() * 6500000),
      assignedRepId: rep.id,
      dataCompletenessPct: hasUnknown ? 78 : 94,
      unknownFields: hasUnknown
        ? [
            {
              field: 'legacy_asset_tag',
              blueprintId: anchorBp.id,
              slotId: anchorBp.slots[Math.min(1, anchorBp.slots.length - 1)].slotId,
              reason: 'Synthetic unverified field (UNKNOWN_DATA)',
              verified: false,
            },
          ]
        : [],
      lineageSource: 'Synthetic-Batch-ERP',
      lastOrderDate,
      dataUpdatedAt,
    });

    // Anchor order line
    const anchorSku = catalog.find((p) => p.sku === firstSlot.primarySku) ?? catalog[0];
    orderLines.push({
      orderId: `GEN-ORD-${i + 1}-A`,
      accountId: id,
      sku: anchorSku.sku,
      qty: 1 + Math.floor(rng() * 3),
      date: lastOrderDate,
      netValueInr: anchorSku.unitPriceInr,
      division: anchorSku.division,
      qualityFlag: 'VALID',
      sourceSystem: 'Synthetic-SAP',
    });

    // 5% duplicate order lines to test validation deduplication
    if (rng() < 0.05) {
      orderLines.push({
        orderId: `GEN-ORD-${i + 1}-A`,
        accountId: id,
        sku: anchorSku.sku,
        qty: 1,
        date: lastOrderDate,
        netValueInr: anchorSku.unitPriceInr,
        division: anchorSku.division,
        qualityFlag: 'DUPLICATE_ORDER',
        sourceSystem: 'Synthetic-CRM-Shadow',
      });
    }

    // 25% active/expiring contracts
    if (rng() < 0.25) {
      const annuitySlot = anchorBp.slots.find((s) => s.role === 'ANNUITY');
      if (annuitySlot) {
        contracts.push({
          contractId: `GEN-CTR-${i + 1}`,
          accountId: id,
          sku: annuitySlot.primarySku,
          startDate: '2026-01-15',
          renewalDate: '2026-12-28',
          arrValueInr: 120000,
          status: rng() < 0.5 ? 'EXPIRING_SOON' : 'ACTIVE',
        });
      }
    }

    // 15% customer interaction signals (including 3% objection holds)
    if (rng() < 0.15) {
      const isObj = rng() < 0.2;
      interactions.push({
        id: `GEN-INT-${i + 1}`,
        accountId: id,
        date: '2026-11-20',
        type: isObj ? 'OBJECTION' : 'ENQUIRY',
        division: anchorBp.division,
        relatedBlueprintId: anchorBp.id,
        sentiment: isObj ? 'NEGATIVE' : 'POSITIVE',
        summary: isObj ? 'Budget deferred to next quarter' : 'Requested solution upgrade',
        signalImpact: isObj ? 'OBJECTION_HOLD' : 'BOOST',
        actor: rep.name,
      });
    }
  }

  return {
    accounts,
    orderLines,
    contracts,
    interactions,
    blueprints,
    catalog,
    reps: SALES_REPS,
  };
}
