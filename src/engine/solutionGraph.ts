import {
  Account,
  PolicyConfig,
  ProductSku,
  SolutionBlueprint,
  SolutionGraphEdge,
  SolutionGraphNode,
} from '../types/domain';
import { AccountInstalledSummary } from './installedBase';

export interface SolutionGraph {
  nodes: SolutionGraphNode[];
  edges: SolutionGraphEdge[];
}

export interface OptimizedBundleRecommendation {
  blueprintId: string;
  blueprintName: string;
  selectedSkus: ProductSku[];
  oneTimeInr: number;
  arrInr: number;
  totalInr: number;
  blendedMarginPct: number;
  completenessBeforePct: number;
  completenessAfterPct: number;
  passesMarginFloor: boolean;
  withinBudget: boolean;
  rationale: string[];
}

/**
 * Builds an explicit Solution Opportunity Graph for an account (or catalog-wide when account is omitted)
 * directly from PRODUCT_CATALOG, SOLUTION_BLUEPRINTS, and verified installed base.
 */
export function buildSolutionOpportunityGraph(
  blueprints: SolutionBlueprint[],
  catalog: ProductSku[],
  account?: Account,
  installed?: AccountInstalledSummary,
): SolutionGraph {
  const nodesMap = new Map<string, SolutionGraphNode>();
  const edges: SolutionGraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const pushEdge = (
    source: string,
    target: string,
    relation: SolutionGraphEdge['relation'],
    weight = 1,
  ) => {
    const key = `${source}::${relation}::${target}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({
      id: `EDGE-${edges.length + 1}`,
      source,
      target,
      relation,
      weight,
    });
  };

  if (account) {
    nodesMap.set(account.id, {
      id: account.id,
      kind: 'ACCOUNT',
      label: account.name,
      sublabel: account.segment,
    });
  }

  for (const bp of blueprints) {
    nodesMap.set(bp.id, {
      id: bp.id,
      kind: 'BLUEPRINT',
      label: bp.id,
      sublabel: bp.name,
      division: bp.division,
    });
  }

  const skuMap = new Map(catalog.map((p) => [p.sku, p]));

  for (const prod of catalog) {
    let status: SolutionGraphNode['status'] = 'GAP';
    if (installed) {
      if (installed.expiringContractSkus.has(prod.sku)) {
        status = 'EXPIRING';
      } else if (installed.activeContractSkus.has(prod.sku)) {
        status = 'ACTIVE_CONTRACT';
      } else if (installed.validInstalledSkus.has(prod.sku)) {
        status = 'OWNED';
      }
    }

    nodesMap.set(prod.sku, {
      id: prod.sku,
      kind: prod.isRecurring ? 'SERVICE' : 'PRODUCT',
      label: prod.sku,
      sublabel: prod.name,
      division: prod.division,
      status,
    });

    if (account && installed) {
      if (installed.expiringContractSkus.has(prod.sku)) {
        pushEdge(account.id, prod.sku, 'RENEWAL_DUE', 1);
      } else if (installed.activeContractSkus.has(prod.sku)) {
        pushEdge(account.id, prod.sku, 'SUBSCRIBES_TO', 1);
      } else if (installed.validInstalledSkus.has(prod.sku)) {
        pushEdge(account.id, prod.sku, 'OWNS', 1);
      }
    }

    for (const reqSku of prod.requiresSkus ?? []) {
      if (skuMap.has(reqSku)) pushEdge(prod.sku, reqSku, 'REQUIRES', 1);
    }
    for (const compSku of prod.complementsSkus ?? []) {
      if (skuMap.has(compSku)) pushEdge(prod.sku, compSku, 'COMPLEMENTS', 0.8);
    }
    for (const subSku of prod.substitutesSkus ?? []) {
      if (skuMap.has(subSku)) pushEdge(prod.sku, subSku, 'SUBSTITUTES', 0.7);
    }
    for (const svcSku of prod.enablesServiceSkus ?? []) {
      if (skuMap.has(svcSku)) pushEdge(prod.sku, svcSku, 'ENABLES_SERVICE', 0.9);
    }
    if (prod.incompatibleTags && prod.incompatibleTags.length > 0) {
      for (const other of catalog) {
        if (other.sku === prod.sku) continue;
        if (other.compatibilityTags.some((t) => prod.incompatibleTags!.includes(t))) {
          pushEdge(prod.sku, other.sku, 'CONFLICTS_WITH', 1);
        }
      }
    }
  }

  for (const bp of blueprints) {
    for (const slot of bp.slots) {
      for (const sku of [slot.primarySku, ...slot.alternativeSkus]) {
        if (skuMap.has(sku)) {
          pushEdge(sku, bp.id, 'BELONGS_TO_SOLUTION', slot.role === 'REQUIRED' ? 1 : 0.6);
        }
      }
    }
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges,
  };
}

/**
 * Deterministic constraint-aware bundle optimizer using blueprint slots + graph edges.
 * Maximizes required completeness & recurring margin while obeying segment, compatibility,
 * stock, margin floor, and optional budget constraints.
 */
export function optimizeSolutionBundle(
  account: Account,
  blueprint: SolutionBlueprint,
  catalog: ProductSku[],
  installed: AccountInstalledSummary,
  policy: PolicyConfig,
  maxBudgetInr?: number,
): OptimizedBundleRecommendation {
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const selected: ProductSku[] = [];
  const rationale: string[] = [];

  let installedKnown = 0;
  let unknownCount = 0;

  // Track tags available once bundle is installed
  const effectiveTags = new Set(installed.installedCompatibilityTags);
  const effectiveSkus = new Set(installed.validInstalledSkus);

  const isEligible = (prod: ProductSku): boolean => {
    if (!prod.inStock) return false;
    if (!prod.allowedSegments.includes(account.segment)) return false;
    if (
      installed.activeContractSkus.has(prod.sku) &&
      !installed.expiringContractSkus.has(prod.sku)
    ) {
      return false;
    }
    if (prod.requiresTags && !prod.requiresTags.some((t) => effectiveTags.has(t))) {
      return false;
    }
    if (prod.requiresSkus && !prod.requiresSkus.some((s) => effectiveSkus.has(s))) {
      return false;
    }
    return true;
  };

  // Pass 1: Fill missing REQUIRED slots (prefer primary; substitute if segment/budget requires)
  // Pass 2: Fill ANNUITY slots to lift recurring revenue & blended margin
  // Pass 3: Fill OPTIONAL slots if margin floor & budget permit
  const orderedSlots = [
    ...blueprint.slots.filter((s) => s.role === 'REQUIRED'),
    ...blueprint.slots.filter((s) => s.role === 'ANNUITY'),
    ...blueprint.slots.filter((s) => s.role === 'OPTIONAL'),
  ];

  for (const slot of orderedSlots) {
    if (installed.unknownSlotMap.has(`${blueprint.id}::${slot.slotId}`)) {
      unknownCount += 1;
      rationale.push(`Skipped ${slot.label}: UNKNOWN_DATA protected from pitching.`);
      continue;
    }

    const candidates = [slot.primarySku, ...slot.alternativeSkus];
    const alreadyHas = candidates.some(
      (sku) =>
        installed.validInstalledSkus.has(sku) &&
        !installed.expiringContractSkus.has(sku),
    );
    if (alreadyHas) {
      installedKnown += 1;
      continue;
    }

    const eligibleOptions = candidates
      .map((s) => skuMap.get(s))
      .filter((p): p is ProductSku => Boolean(p && isEligible(p)));

    if (eligibleOptions.length === 0) continue;

    // Sort options: prefer highest margin that meets floor, then budget fit
    eligibleOptions.sort((a, b) => {
      const aAbove = a.marginPct >= policy.marginFloorPct ? 1 : 0;
      const bAbove = b.marginPct >= policy.marginFloorPct ? 1 : 0;
      if (aAbove !== bAbove) return bAbove - aAbove;
      if (maxBudgetInr !== undefined) {
        return a.unitPriceInr - b.unitPriceInr;
      }
      return b.marginPct - a.marginPct;
    });

    const chosen = eligibleOptions[0];
    const currentTotal = selected.reduce((s, p) => s + p.unitPriceInr, 0);
    if (
      maxBudgetInr !== undefined &&
      currentTotal + chosen.unitPriceInr > maxBudgetInr &&
      slot.role !== 'REQUIRED'
    ) {
      rationale.push(
        `Omitted optional ${chosen.sku} to respect ₹${maxBudgetInr.toLocaleString('en-IN')} budget cap.`,
      );
      continue;
    }

    // Check if adding an optional low-margin item breaks margin floor
    const testBundle = [...selected, chosen];
    const rev = testBundle.reduce((s, p) => s + p.unitPriceInr, 0);
    const cost = testBundle.reduce((s, p) => s + p.costInr, 0);
    const testMargin = rev > 0 ? ((rev - cost) / rev) * 100 : 0;
    if (slot.role === 'OPTIONAL' && testMargin < policy.marginFloorPct) {
      rationale.push(
        `Rejected ${chosen.sku} (${chosen.marginPct.toFixed(1)}% margin): blended margin would fall below ${policy.marginFloorPct}%.`,
      );
      continue;
    }

    selected.push(chosen);
    effectiveSkus.add(chosen.sku);
    for (const tag of chosen.compatibilityTags) effectiveTags.add(tag);

    if (chosen.sku !== slot.primarySku) {
      rationale.push(
        `Substituted ${chosen.sku} for ${slot.primarySku} in ${slot.label} (segment/margin/budget optimization).`,
      );
    } else if (chosen.isRecurring) {
      rationale.push(
        `Attached recurring ${chosen.sku} (${chosen.marginPct.toFixed(1)}% margin) to boost ARR & blended margin.`,
      );
    } else {
      rationale.push(`Added ${chosen.sku} to close ${slot.label} (${slot.role}) gap.`);
    }
  }

  const oneTimeInr = selected
    .filter((p) => !p.isRecurring)
    .reduce((s, p) => s + p.unitPriceInr, 0);
  const arrInr = selected
    .filter((p) => p.isRecurring)
    .reduce((s, p) => s + p.unitPriceInr, 0);
  const totalInr = oneTimeInr + arrInr;
  const totalCost = selected.reduce((s, p) => s + p.costInr, 0);
  const blendedMarginPct = totalInr > 0 ? ((totalInr - totalCost) / totalInr) * 100 : 0;

  const knownSlots = Math.max(1, blueprint.slots.length - unknownCount);
  const completenessBeforePct = Math.round((installedKnown / knownSlots) * 100);
  const completenessAfterPct = Math.min(
    100,
    Math.round(((installedKnown + selected.length) / knownSlots) * 100),
  );

  return {
    blueprintId: blueprint.id,
    blueprintName: blueprint.name,
    selectedSkus: selected,
    oneTimeInr,
    arrInr,
    totalInr,
    blendedMarginPct,
    completenessBeforePct,
    completenessAfterPct,
    passesMarginFloor: selected.length === 0 || blendedMarginPct >= policy.marginFloorPct,
    withinBudget: maxBudgetInr === undefined || totalInr <= maxBudgetInr,
    rationale,
  };
}
