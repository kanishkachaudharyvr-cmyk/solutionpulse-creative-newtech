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
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Draft Quotation Drawer"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#262626] bg-[#0a0a0a] text-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#262626] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[#ccf381]" />
              <h2 className="font-display text-base font-bold text-white">
                Draft BOM &amp; Solution Quotation
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#a1a1aa]">
              {account.name} · {blueprint?.id} ({opportunity.id})
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              title="Download Draft BOM as CSV"
              className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#121212] px-3 py-1.5 text-[11px] font-semibold text-white hover:border-[#ccf381]"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Print / Save Draft Quote"
              className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#121212] px-3 py-1.5 text-[11px] font-semibold text-white hover:border-[#ccf381]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quote drawer"
              className="rounded-full p-1.5 text-[#a1a1aa] hover:bg-[#1a1a1a] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Revenue Split Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-3">
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                One-Time Revenue
              </div>
              <div className="font-display mt-1 text-base font-bold text-white">
                {formatInr(quote.oneTimeRevenueInr)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3">
              <div className="text-[11px] font-medium text-[#ccf381]">
                Recurring ARR / AMC
              </div>
              <div className="font-display mt-1 text-base font-bold text-[#ccf381]">
                {formatInr(quote.recurringArrInr)}
              </div>
            </div>
            <div
              className={`rounded-2xl border p-3 ${
                quote.passesMarginGuardrail
                  ? 'border-[#262626] bg-[#121212]'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Blended Margin
              </div>
              <div
                className={`font-display mt-1 text-base font-bold ${
                  quote.passesMarginGuardrail ? 'text-white' : 'text-rose-400'
                }`}
              >
                {formatPct(quote.blendedMarginPct)}
              </div>
            </div>
          </div>

          {/* Draft BOM Table */}
          <div className="mt-5">
            <h3 className="text-xs font-bold tracking-wider text-[#a1a1aa] uppercase">
              Bill of Materials (BOM)
            </h3>
            <div className="mt-2 overflow-hidden rounded-2xl border border-[#262626] bg-[#121212]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262626] bg-[#1a1a1a] text-[11px] font-semibold text-[#a1a1aa]">
                  <tr>
                    <th className="px-3 py-2">Component / SKU</th>
                    <th className="px-3 py-2">Billing</th>
                    <th className="px-3 py-2 text-right">Margin</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {quote.lines.map((line) => (
                    <tr key={line.sku}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-white">
                          {line.name}
                        </div>
                        <div className="font-mono text-[10px] text-[#a1a1aa]">
                          {line.sku} · {line.division}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            line.isRecurring
                              ? 'bg-[#ccf381]/15 text-[#ccf381]'
                              : 'bg-[#262626] text-white/80'
                          }`}
                        >
                          {line.isRecurring ? 'Annual ARR' : 'One-Time'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/80">
                        {formatPct(line.marginPct)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-white">
                        {formatInr(line.lineRevenueInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Optional Add-Ons Quick Toggle */}
          {opportunity.eligibleAddOnSkus.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-bold tracking-wider text-[#a1a1aa] uppercase">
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
                      className={`flex cursor-pointer items-center justify-between rounded-2xl border px-3 py-2.5 text-xs transition ${
                        active
                          ? 'border-[#ccf381] bg-[#1a1a1a]'
                          : 'border-[#262626] bg-[#121212] hover:border-[#404040]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => onToggleAddOn(opportunity.id, addSku)}
                          className="h-4 w-4 rounded border-[#404040] accent-[#ccf381]"
                        />
                        <div>
                          <div className="font-semibold text-white">
                            {prod.name}
                          </div>
                          <div className="text-[10px] text-[#a1a1aa]">
                            {prod.isRecurring ? 'Annual ARR' : 'One-Time'} · Margin{' '}
                            {formatPct(prod.marginPct)}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-[#ccf381]">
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
            className={`mt-4 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
              quote.passesMarginGuardrail
                ? 'border-[#ccf381]/30 bg-[#ccf381]/10 text-[#ccf381]'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {quote.passesMarginGuardrail ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#ccf381]" />
            ) : (
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <div>
              <div className="font-bold">
                {quote.passesMarginGuardrail
                  ? `Gross-Margin Guardrail Passed (${formatPct(quote.blendedMarginPct)} ≥ ${policy.marginFloorPct}% floor)`
                  : `Margin Guardrail Blocked (${formatPct(quote.blendedMarginPct)} < ${policy.marginFloorPct}% floor)`}
              </div>
              <p className="mt-0.5 text-[11px] opacity-90">
                {quote.passesMarginGuardrail
                  ? 'Human approval required: generating a draft quote records Quoted Value (not Realized Revenue).'
                  : 'Attach higher-margin services/annuities or obtain Sales Head exception approval before quoting.'}
              </p>
            </div>
          </div>

          {/* Credit Split Attribution */}
          <div className="mt-4 rounded-2xl border border-[#262626] bg-[#121212] p-3.5 text-xs">
            <div className="font-bold text-white">
              Proposed Credit Attribution ({policy.leadSplitPct}% /{' '}
              {policy.collaboratorSplitPct}%)
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[#a1a1aa]">
                Lead Owner: <strong className="text-white">{leadOwner?.name}</strong> (
                {policy.leadSplitPct}%)
              </span>
              <span className="font-mono font-bold text-[#ccf381]">
                {formatInr(quote.leadOwnerCreditInr)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[#a1a1aa]">
                Collaborator: <strong className="text-white">{collaborator?.name}</strong> (
                {policy.collaboratorSplitPct}%)
              </span>
              <span className="font-mono font-bold text-white">
                {formatInr(quote.collaboratorCreditInr)}
              </span>
            </div>
            <p className="mt-2 text-[10px] text-[#a1a1aa]">
              Configurable demonstration assumption; requires company policy approval prior to production rollout.
            </p>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#262626] bg-[#121212] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#404040] bg-transparent px-5 py-2 text-xs font-semibold text-white hover:bg-[#1a1a1a]"
          >
            Close
          </button>

          {opportunity.status === 'QUOTED' ||
          opportunity.status === 'NEGOTIATION' ||
          opportunity.status === 'WON' ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ccf381]/15 px-4 py-2 text-xs font-bold text-[#ccf381]">
              <CheckCircle2 className="h-4 w-4 text-[#ccf381]" />
              Draft Quote Generated (Status: {opportunity.status})
            </div>
          ) : (
            <button
              type="button"
              disabled={!quote.passesMarginGuardrail || !canQuoteNow}
              onClick={() => onGenerateQuote(opportunity.id)}
              className={`rounded-full px-5 py-2 text-xs font-bold transition ${
                quote.passesMarginGuardrail && canQuoteNow
                  ? 'bg-[#ccf381] text-black hover:scale-105'
                  : 'cursor-not-allowed bg-[#262626] text-[#a1a1aa]'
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
