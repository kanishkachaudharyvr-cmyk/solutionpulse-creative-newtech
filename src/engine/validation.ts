import {
  Account,
  DataValidationReport,
  OrderLine,
  ProductSku,
} from '../types/domain';

const USD_TO_INR_REFERENCE_RATE = 84;

/**
 * Canonical SKU alias mapping to reconcile legacy ERP/Tally naming variants.
 */
const SKU_ALIAS_MAP: Record<string, string> = {
  'FORTI-NGFW-400': 'NGFW-PRO-400',
  'NGFW400': 'NGFW-PRO-400',
  'SW-CORE-48': 'SWT-CORE-48P',
  'ZTNA-GW-100': 'ZTNA-GATEWAY-100',
  'UPS-10KVA-RACK': 'UPS-RACK-10KVA',
};

export function normalizeSku(rawSku: string): { sku: string; wasNormalized: boolean } {
  const cleaned = rawSku.trim().toUpperCase();
  const mapped = SKU_ALIAS_MAP[cleaned];
  if (mapped) {
    return { sku: mapped, wasNormalized: mapped !== rawSku };
  }
  return { sku: cleaned, wasNormalized: cleaned !== rawSku };
}

export function normalizeCurrencyInr(
  amount: number,
  currency: 'INR' | 'USD' = 'INR',
): { valueInr: number; converted: boolean } {
  if (currency === 'USD') {
    return { valueInr: Math.round(amount * USD_TO_INR_REFERENCE_RATE), converted: true };
  }
  return { valueInr: amount, converted: false };
}

export function daysBetweenIso(isoDate: string, referenceDateIso = '2026-12-09T00:00:00+05:30'): number {
  const ts = new Date(isoDate).getTime();
  const ref = new Date(referenceDateIso).getTime();
  if (Number.isNaN(ts) || Number.isNaN(ref)) return 999;
  return Math.max(0, Math.round((ref - ts) / (1000 * 60 * 60 * 24)));
}

/**
 * Validates, deduplicates, and cleans cross-division order lines and accounts.
 * Preserves lineage and surfaces conflicting/stale/unknown records instead of dropping silently.
 */
export function validateAndNormalizeDataset(
  accounts: Account[],
  orderLines: OrderLine[],
  catalog: ProductSku[],
  maxStalenessDays = 120,
  referenceDateIso = '2026-12-09T00:00:00+05:30',
): {
  cleanOrders: OrderLine[];
  report: DataValidationReport;
} {
  const accountSet = new Set(accounts.map((a) => a.id));
  const catalogSet = new Set(catalog.map((p) => p.sku));
  const seenOrders = new Set<string>();
  const issues: DataValidationReport['issues'] = [];

  let validOrdersCount = 0;
  let rejectedOrFlaggedOrdersCount = 0;
  let duplicateOrdersResolvedCount = 0;
  let conflictingRecordsCount = 0;
  let normalizedSkusCount = 0;
  let currencyConvertedCount = 0;

  const cleanOrders: OrderLine[] = [];

  for (const rawOrder of orderLines) {
    const { sku, wasNormalized } = normalizeSku(rawOrder.sku);
    if (wasNormalized) normalizedSkusCount += 1;

    const { valueInr, converted } = normalizeCurrencyInr(
      rawOrder.netValueInr,
      rawOrder.currency ?? 'INR',
    );
    if (converted) currencyConvertedCount += 1;

    const order: OrderLine = {
      ...rawOrder,
      sku,
      netValueInr: valueInr,
      currency: 'INR',
    };

    if (!accountSet.has(order.accountId)) {
      rejectedOrFlaggedOrdersCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'ERROR',
        code: 'UNKNOWN_ACCOUNT_ID',
        message: `Order ${order.orderId} references unmapped account ${order.accountId}.`,
      });
      continue;
    }

    if (!catalogSet.has(order.sku)) {
      rejectedOrFlaggedOrdersCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'ERROR',
        code: 'UNKNOWN_SKU',
        message: `Order ${order.orderId} references unknown SKU ${order.sku}.`,
      });
      continue;
    }

    const orderTs = new Date(order.date).getTime();
    if (Number.isNaN(orderTs)) {
      rejectedOrFlaggedOrdersCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'ERROR',
        code: 'INVALID_TIMESTAMP',
        message: `Order ${order.orderId} has invalid date "${order.date}".`,
      });
      continue;
    }

    const dedupOrderKey = `${order.orderId}::${order.accountId}::${order.sku}`;
    if (order.qualityFlag === 'DUPLICATE_ORDER' || seenOrders.has(dedupOrderKey)) {
      duplicateOrdersResolvedCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'WARNING',
        code: 'DUPLICATE_ORDER_RESOLVED',
        message: `Duplicate order line ${order.orderId} (${order.sku}) from ${order.sourceSystem} resolved without double counting.`,
      });
      continue;
    }
    seenOrders.add(dedupOrderKey);

    if (order.qualityFlag === 'CONFLICTING_RECORD') {
      conflictingRecordsCount += 1;
      rejectedOrFlaggedOrdersCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'WARNING',
        code: 'CONFLICTING_RECORD',
        message: `Order ${order.orderId} (${order.sku}) flagged CONFLICTING_RECORD across ${order.sourceSystem}; quarantined for verification.`,
      });
      cleanOrders.push(order);
      continue;
    }

    if (order.qualityFlag !== 'VALID') {
      rejectedOrFlaggedOrdersCount += 1;
      issues.push({
        recordId: order.orderId,
        accountId: order.accountId,
        severity: 'INFO',
        code: order.qualityFlag,
        message: `Order ${order.orderId} (${order.sku}) marked ${order.qualityFlag}; excluded from verified installed base.`,
      });
      cleanOrders.push(order);
      continue;
    }

    validOrdersCount += 1;
    cleanOrders.push(order);
  }

  let staleAccountsCount = 0;
  let unknownFieldsCount = 0;
  for (const acc of accounts) {
    const age = daysBetweenIso(acc.dataUpdatedAt, referenceDateIso);
    if (age > maxStalenessDays) {
      staleAccountsCount += 1;
      issues.push({
        recordId: acc.id,
        accountId: acc.id,
        severity: 'WARNING',
        code: 'STALE_ACCOUNT_FEED',
        message: `${acc.name} CRM/ERP sync is ${age} days old (> ${maxStalenessDays}d freshness threshold).`,
      });
    }
    for (const uf of acc.unknownFields) {
      if (!uf.verified) {
        unknownFieldsCount += 1;
        issues.push({
          recordId: uf.field,
          accountId: acc.id,
          severity: 'INFO',
          code: 'UNKNOWN_DATA_ISOLATED',
          message: `${acc.name} · ${uf.blueprintId}/${uf.slotId}: ${uf.reason}`,
        });
      }
    }
  }

  const totalChecked = Math.max(1, validOrdersCount + rejectedOrFlaggedOrdersCount + duplicateOrdersResolvedCount);
  const overallQualityScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        ((validOrdersCount + 0.5 * duplicateOrdersResolvedCount) / totalChecked) * 100 -
          staleAccountsCount * 2,
      ),
    ),
  );

  return {
    cleanOrders,
    report: {
      validOrdersCount,
      rejectedOrFlaggedOrdersCount,
      duplicateOrdersResolvedCount,
      conflictingRecordsCount,
      staleAccountsCount,
      unknownFieldsCount,
      normalizedSkusCount,
      currencyConvertedCount,
      issues,
      overallQualityScore,
    },
  };
}
