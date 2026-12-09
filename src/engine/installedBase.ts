import {
  Account,
  BlueprintCompleteness,
  BlueprintSlotEvaluation,
  ContractAnnuity,
  OrderLine,
  ProductSku,
  SolutionBlueprint,
} from '../types/domain';
import { normalizeSku } from './validation';

export interface AccountInstalledSummary {
  validInstalledSkus: Set<string>;
  activeContractSkus: Set<string>;
  expiringContractSkus: Set<string>;
  conflictingSkus: Set<string>;
  unknownSlotMap: Map<string, { reason: string; source: string; field: string }>;
  installedCompatibilityTags: Set<string>;
  validOrders: OrderLine[];
  flaggedOrders: OrderLine[];
}

/**
 * Derives an account's installed base strictly from VALID order lines and contracts.
 * Unknown/conflicting/unverified fields are isolated so they are never silently treated as missing products.
 */
export function computeInstalledBase(
  account: Account,
  orderLines: OrderLine[],
  contracts: ContractAnnuity[],
  catalog: ProductSku[],
): AccountInstalledSummary {
  const accountOrders = orderLines
    .filter((o) => o.accountId === account.id)
    .map((o) => ({ ...o, sku: normalizeSku(o.sku).sku }));
  const validOrders = accountOrders.filter((o) => o.qualityFlag === 'VALID');
  const flaggedOrders = accountOrders.filter((o) => o.qualityFlag !== 'VALID');
  const conflictingSkus = new Set<string>(
    accountOrders
      .filter((o) => o.qualityFlag === 'CONFLICTING_RECORD')
      .map((o) => o.sku),
  );

  const validInstalledSkus = new Set<string>(validOrders.map((o) => o.sku));
  const activeContractSkus = new Set<string>();
  const expiringContractSkus = new Set<string>();

  const accountContracts = contracts.filter((c) => c.accountId === account.id);
  for (const c of accountContracts) {
    if (c.status === 'ACTIVE') {
      activeContractSkus.add(c.sku);
      validInstalledSkus.add(c.sku);
    } else if (c.status === 'EXPIRING_SOON') {
      expiringContractSkus.add(c.sku);
      validInstalledSkus.add(c.sku);
    }
  }

  const unknownSlotMap = new Map<string, { reason: string; source: string; field: string }>();
  for (const uf of account.unknownFields) {
    if (uf.verified) continue;
    unknownSlotMap.set(`${uf.blueprintId}::${uf.slotId}`, {
      reason: uf.reason,
      source: account.lineageSource,
      field: uf.field,
    });
  }

  const skuLookup = new Map(catalog.map((p) => [p.sku, p]));
  const installedCompatibilityTags = new Set<string>();
  for (const sku of validInstalledSkus) {
    const product = skuLookup.get(sku);
    if (product) {
      for (const tag of product.compatibilityTags) {
        installedCompatibilityTags.add(tag);
      }
    }
  }

  return {
    validInstalledSkus,
    activeContractSkus,
    expiringContractSkus,
    conflictingSkus,
    unknownSlotMap,
    installedCompatibilityTags,
    validOrders,
    flaggedOrders,
  };
}

/**
 * Evaluates a single account against all solution blueprints.
 * Distinguishes INSTALLED, TRUE_GAP, and UNKNOWN_DATA slots.
 */
export function evaluateAccountBlueprints(
  _account: Account,
  blueprints: SolutionBlueprint[],
  installed: AccountInstalledSummary,
): BlueprintCompleteness[] {
  return blueprints.map((blueprint) => {
    const slotEvaluations: BlueprintSlotEvaluation[] = blueprint.slots.map(
      (slot) => {
        const candidateSkus = [slot.primarySku, ...slot.alternativeSkus];
        const matchedSku = candidateSkus.find((sku) =>
          installed.validInstalledSkus.has(sku),
        );

        if (matchedSku) {
          const isContract =
            installed.activeContractSkus.has(matchedSku) ||
            installed.expiringContractSkus.has(matchedSku);
          return {
            slot,
            state: 'INSTALLED',
            installedSku: matchedSku,
            installedSource: isContract ? 'Active/Renewal Contract' : 'Verified ERP Order',
          };
        }

        const unknownEntry = installed.unknownSlotMap.get(
          `${blueprint.id}::${slot.slotId}`,
        );
        if (unknownEntry) {
          return {
            slot,
            state: 'UNKNOWN_DATA',
            unknownReason: unknownEntry.reason,
            installedSource: unknownEntry.source,
          };
        }

        return {
          slot,
          state: 'TRUE_GAP',
        };
      },
    );

    const requiredSlots = slotEvaluations.filter(
      (s) => s.slot.role === 'REQUIRED',
    );
    const installedRequired = requiredSlots.filter(
      (s) => s.state === 'INSTALLED',
    ).length;
    const totalInstalled = slotEvaluations.filter(
      (s) => s.state === 'INSTALLED',
    ).length;
    const unknownCount = slotEvaluations.filter(
      (s) => s.state === 'UNKNOWN_DATA',
    ).length;

    const knownSlots = blueprint.slots.length - unknownCount;
    const completenessPct =
      knownSlots > 0 ? Math.round((totalInstalled / knownSlots) * 100) : 0;

    return {
      blueprint,
      slotEvaluations,
      installedCount: totalInstalled,
      requiredCount: installedRequired,
      unknownCount,
      completenessPct,
    };
  });
}
