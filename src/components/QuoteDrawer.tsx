import React from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Lock,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Account,
  Opportunity,
  PolicyConfig,
  ProductSku,
  SalesRep,
  SolutionBlueprint,
} from '../types/domain';
import { calculateQuoteSummary } from '../engine/opportunityEngine';
import { formatInr, formatPct } from '../engine/formatters';

interface QuoteDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: Opportunity;
  account: Account;
  blueprint?: SolutionBlueprint;
  catalog: ProductSku[];
  reps: SalesRep[];
  policy: PolicyConfig;
  onToggleAddOn: (opportunityId: string, sku: string) => void;
  onGenerateQuote: (opportunityId: string) => void;
}

export const QuoteDrawer: React.FC<QuoteDrawerProps> = ({
  isOpen,
  onClose,
  opportunity,
  account,
  blueprint,
  catalog,
  reps,
  policy,
  onToggleAddOn,
  onGenerateQuote,
}) => {
  if (!isOpen) return null;

  const quote = calculateQuoteSummary(opportunity, catalog, policy);
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const repMap = new Map(reps.map((r) => [r.id, r]));
  const leadOwner = repMap.get(opportunity.leadOwnerId);
  const collaborator = repMap.get(opportunity.collaboratorId);

  const handleDownloadCsv = () => {
    const header = [
      'OpportunityID',
      'Account',
      'Blueprint',
      'SKU',
      'ProductName',
      'Division',
      'BillingCycle',
      'Qty',
      'UnitPriceINR',
      'MarginPct',
    ];
    const rows = quote.lines.map((l) => [
      opportunity.id,
      `"${account.name.replace(/"/g, '""')}"`,
      blueprint?.id ?? opportunity.blueprintId,
      l.sku,
      `"${l.name.replace(/"/g, '""')}"`,
      `"${l.division}"`,
      l.billingCycle,
      String(l.qty),
      String(l.lineRevenueInr),
      l.marginPct.toFixed(1),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${opportunity.id}_${account.id}_DraftBOM.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canQuoteNow =
    opportunity.status === 'ACCEPTED' ||
    opportunity.status === 'ASSIGNED' ||
    opportunity.status === 'DETECTED' ||
    opportunity.status === 'REASSIGNED';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Draft Quotation Drawer"
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Draft BOM &amp; Solution Quotation
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {account.name} · {blueprint?.id} ({opportunity.id})
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              title="Download Draft BOM as CSV"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Print / Save Draft Quote"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quote drawer"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Revenue Split Cards: One-Time vs Recurring ARR/AMC */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                One-Time Revenue
              </div>
              <div className="mt-1 text-base font-extrabold text-slate-900">
                {formatInr(quote.oneTimeRevenueInr)}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-[11px] font-medium text-emerald-700">
                Recurring ARR / AMC
              </div>
              <div className="mt-1 text-base font-extrabold text-emerald-900">
                {formatInr(quote.recurringArrInr)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                quote.passesMarginGuardrail
                  ? 'border-indigo-200 bg-indigo-50'
                  : 'border-rose-300 bg-rose-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-600">
                Blended Margin
              </div>
              <div
                className={`mt-1 text-base font-extrabold ${
                  quote.passesMarginGuardrail
                    ? 'text-indigo-900'
                    : 'text-rose-700'
                }`}
              >
                {formatPct(quote.blendedMarginPct)}
              </div>
            </div>
          </div>

          {/* Draft BOM Table */}
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Bill of Materials (BOM)
            </h3>
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Component / SKU</th>
                    <th className="px-3 py-2">Billing</th>
                    <th className="px-3 py-2 text-right">Margin</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quote.lines.map((line) => (
                    <tr key={line.sku}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {line.name}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {line.sku} · {line.division}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            line.isRecurring
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {line.isRecurring ? 'Annual ARR' : 'One-Time'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                        {formatPct(line.marginPct)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        {formatInr(line.lineRevenueInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Optional Add-Ons Quick Toggle Inside Drawer */}
          {opportunity.eligibleAddOnSkus.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Optional Solution Add-Ons &amp; Annuities
              </h3>
              <div className="mt-2 flex flex-col gap-2">
                {opportunity.eligibleAddOnSkus.map((addSku) => {
                  const prod = skuMap.get(addSku);
                  if (!prod) return null;
                  const active = opportunity.selectedAddOnSkus.includes(addSku);
                  return (
                    <label
                      key={addSku}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => onToggleAddOn(opportunity.id, addSku)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="font-semibold text-slate-900">
                            {prod.name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {prod.isRecurring ? 'Annual ARR' : 'One-Time'} · Margin{' '}
                            {formatPct(prod.marginPct)}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatInr(prod.unitPriceInr)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Margin Guardrail Status */}
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
              quote.passesMarginGuardrail
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            {quote.passesMarginGuardrail ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <div>
              <div className="font-bold">
                {quote.passesMarginGuardrail
                  ? `Gross-Margin Guardrail Passed (${formatPct(quote.blendedMarginPct)} ≥ ${policy.marginFloorPct}% floor)`
                  : `Margin Guardrail Blocked (${formatPct(quote.blendedMarginPct)} < ${policy.marginFloorPct}% floor)`}
              </div>
              <p className="mt-0.5 text-[11px] opacity-85">
                {quote.passesMarginGuardrail
                  ? 'Human approval required: generating a draft quote records Quoted Value (not Realized Revenue).'
                  : 'Attach higher-margin services/annuities or obtain Sales Head exception approval before quoting.'}
              </p>
            </div>
          </div>

          {/* Credit Split Attribution */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="font-bold text-slate-800">
              Proposed Credit Attribution ({policy.leadSplitPct}% /{' '}
              {policy.collaboratorSplitPct}%)
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-slate-600">
                Lead Owner: <strong>{leadOwner?.name}</strong> ({policy.leadSplitPct}%)
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatInr(quote.leadOwnerCreditInr)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-slate-600">
                Collaborator: <strong>{collaborator?.name}</strong> (
                {policy.collaboratorSplitPct}%)
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatInr(quote.collaboratorCreditInr)}
              </span>
            </div>
            <p className="mt-2 text-[10px] text-slate-500">
              Configurable demonstration assumption; requires company policy approval prior to production rollout.
            </p>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>

          {opportunity.status === 'QUOTED' ||
          opportunity.status === 'NEGOTIATION' ||
          opportunity.status === 'WON' ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-4 py-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Draft Quote Generated (Status: {opportunity.status})
            </div>
          ) : (
            <button
              type="button"
              disabled={!quote.passesMarginGuardrail || !canQuoteNow}
              onClick={() => onGenerateQuote(opportunity.id)}
              className={`rounded-lg px-5 py-2 text-xs font-bold transition ${
                quote.passesMarginGuardrail && canQuoteNow
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'cursor-not-allowed bg-slate-200 text-slate-500'
              }`}
            >
              Generate Draft Quote &amp; Mark Quoted
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
