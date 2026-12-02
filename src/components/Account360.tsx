import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  FileText,
  HelpCircle,
  Layers,
  Lock,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Account,
  ContractAnnuity,
  Opportunity,
  OrderLine,
  PolicyConfig,
  ProductSku,
  SalesRep,
  SolutionBlueprint,
} from '../types/domain';
import {
  computeInstalledBase,
  evaluateAccountBlueprints,
} from '../engine/installedBase';
import { calculateQuoteSummary } from '../engine/opportunityEngine';
import { formatInr, formatPct } from '../engine/formatters';

interface Account360Props {
  account: Account;
  allAccounts: Account[];
  selectedOpportunity: Opportunity;
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  blueprints: SolutionBlueprint[];
  catalog: ProductSku[];
  reps: SalesRep[];
  policy: PolicyConfig;
  onSelectAccount: (accountId: string) => void;
  onToggleAddOn: (opportunityId: string, sku: string) => void;
  onAcceptOpportunity: (opportunityId: string) => void;
  onOpenQuoteDrawer: () => void;
}

const REASON_LABELS: Record<string, string> = {
  BLUEPRINT_GAP: 'Blueprint Slot Gap',
  PEER_COHORT_ATTACH: 'High Peer-Cohort Attach',
  RENEWAL_PROXIMITY: 'Renewal Window (<45d)',
  RECENT_HARDWARE_BUY: 'Recent Anchor Hardware Buy',
  ANNUITY_ATTACH: 'Recurring ARR / AMC Attach',
  MARGIN_OPTIMAL: 'Above-Floor Gross Margin',
  INSUFFICIENT_COHORT: 'Insufficient Cohort Support',
};

export const Account360: React.FC<Account360Props> = ({
  account,
  allAccounts,
  selectedOpportunity,
  orderLines,
  contracts,
  blueprints,
  catalog,
  reps,
  policy,
  onSelectAccount,
  onToggleAddOn,
  onAcceptOpportunity,
  onOpenQuoteDrawer,
}) => {
  const installed = computeInstalledBase(account, orderLines, contracts, catalog);
  const blueprintEvals = evaluateAccountBlueprints(account, blueprints, installed);
  const primaryBlueprintEval = blueprintEvals.find(
    (b) => b.blueprint.id === selectedOpportunity.blueprintId,
  );
  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const repMap = new Map(reps.map((r) => [r.id, r]));

  const recProduct = skuMap.get(selectedOpportunity.recommendedSku);
  const leadOwner = repMap.get(selectedOpportunity.leadOwnerId);
  const collaborator = repMap.get(selectedOpportunity.collaboratorId);
  const quote = calculateQuoteSummary(selectedOpportunity, catalog, policy);

  const childAccounts = allAccounts.filter((a) => a.parentId === account.id);
  const parentAccount = account.parentId
    ? allAccounts.find((a) => a.id === account.parentId)
    : undefined;

  const isInsufficient = selectedOpportunity.status === 'INSUFFICIENT_DATA';
  const canAccept =
    selectedOpportunity.status === 'OPEN' &&
    selectedOpportunity.guardrailPassed &&
    !isInsufficient;
  const canQuote =
    selectedOpportunity.guardrailPassed &&
    !isInsufficient &&
    selectedOpportunity.status !== 'SUPPRESSED_DUPLICATE';

  return (
    <section className="flex flex-col gap-4">
      {/* Account 360 Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Building2 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-slate-900">
                {account.name}
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {account.segment}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {account.industry}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>ID: {account.id}</span>
              <span>Region: {account.region}</span>
              <span>Annual Spend: {formatInr(account.annualSpendInr)}</span>
              <span className="inline-flex items-center gap-1">
                <Database className="h-3.5 w-3.5 text-slate-400" />
                {account.lineageSource} ({account.dataCompletenessPct}% complete)
              </span>
            </div>

            {/* Parent / Child Hierarchy Pills */}
            {(parentAccount || childAccounts.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {parentAccount && (
                  <button
                    type="button"
                    onClick={() => onSelectAccount(parentAccount.id)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Parent Account: {parentAccount.name} →
                  </button>
                )}
                {childAccounts.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectAccount(child.id)}
                    className="rounded-md border border-indigo-200 bg-indigo-50/70 px-2 py-0.5 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100"
                  >
                    Subsidiary: {child.name} →
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Account Quick Switcher */}
          <div className="flex flex-col items-end gap-1">
            <label
              htmlFor="account-360-select"
              className="text-[11px] font-semibold text-slate-500"
            >
              Inspect Account 360 (15 Synthetic Accounts)
            </label>
            <select
              id="account-360-select"
              value={account.id}
              onChange={(e) => onSelectAccount(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.segment})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Unknown Field Warning (Section 3.1) */}
        {account.unknownFields.length > 0 && (
          <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs text-violet-950">
            <div className="flex items-center gap-1.5 font-bold">
              <HelpCircle className="h-4 w-4 text-violet-700" />
              Unknown Data Field Detected — Not Treated as Missing Product
            </div>
            {account.unknownFields.map((uf) => (
              <p key={uf.field} className="mt-1 text-[11px] text-violet-800">
                <code className="rounded bg-violet-100 px-1 font-semibold">
                  {uf.field}
                </code>{' '}
                ({uf.blueprintId} · {uf.slotId}): {uf.reason}
              </p>
            ))}
          </div>
        )}

        {/* Installed Base & Order Ledger Chips */}
        <div className="mt-4 border-t border-slate-100 pt-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Verified Installed Base ({installed.validOrders.length} Valid Orders ·{' '}
              {installed.activeContractSkus.size + installed.expiringContractSkus.size}{' '}
              Contracts)
            </h3>
            {installed.flaggedOrders.length > 0 && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                {installed.flaggedOrders.length} Unverified Legacy Record Excluded
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {Array.from(installed.validInstalledSkus).map((skuCode) => {
              const p = skuMap.get(skuCode);
              const isExpiring = installed.expiringContractSkus.has(skuCode);
              return (
                <div
                  key={skuCode}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                    isExpiring
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      isExpiring ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  />
                  <div>
                    <span className="font-semibold">{p?.name ?? skuCode}</span>
                    <span className="ml-1.5 font-mono text-[10px] opacity-75">
                      {skuCode}
                    </span>
                    {isExpiring && (
                      <span className="ml-1.5 rounded bg-amber-200 px-1 py-0.5 text-[10px] font-bold">
                        EXPIRING SOON
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Primary Blueprint Completeness & Slot Matrix */}
      {primaryBlueprintEval && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Solution Blueprint: {primaryBlueprintEval.blueprint.id} —{' '}
                {primaryBlueprintEval.blueprint.name}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Blueprint Completeness:
              </span>
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                {primaryBlueprintEval.completenessPct}% (
                {primaryBlueprintEval.installedCount}/
                {primaryBlueprintEval.blueprint.slots.length -
                  primaryBlueprintEval.unknownCount}{' '}
                known slots)
              </span>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {primaryBlueprintEval.blueprint.description}
          </p>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {primaryBlueprintEval.slotEvaluations.map((ev) => {
              const slotProduct = skuMap.get(ev.slot.primarySku);
              const isPrimaryGap =
                ev.slot.slotId === selectedOpportunity.primaryGapSlotId;
              return (
                <div
                  key={ev.slot.slotId}
                  className={`rounded-xl border p-3 ${
                    ev.state === 'INSTALLED'
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : ev.state === 'UNKNOWN_DATA'
                        ? 'border-violet-200 bg-violet-50/60'
                        : isPrimaryGap
                          ? 'border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-300'
                          : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {ev.slot.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        ev.state === 'INSTALLED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : ev.state === 'UNKNOWN_DATA'
                            ? 'bg-violet-100 text-violet-800'
                            : isPrimaryGap
                              ? 'bg-indigo-600 text-white'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ev.state === 'INSTALLED'
                        ? 'Installed'
                        : ev.state === 'UNKNOWN_DATA'
                          ? 'Unknown Data'
                          : isPrimaryGap
                            ? 'Target Gap'
                            : 'Eligible Gap'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-slate-900">
                    {ev.slot.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    {slotProduct?.name ?? ev.slot.primarySku}
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                    {ev.state === 'INSTALLED'
                      ? `SKU: ${ev.installedSku} (${ev.installedSource})`
                      : ev.state === 'UNKNOWN_DATA'
                        ? 'Held for verification (not pitched)'
                        : `${formatInr(slotProduct?.unitPriceInr ?? 0)} · ${slotProduct?.isRecurring ? 'Annual ARR' : 'One-Time'}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Explainable Opportunity Recommendation, Add-On Toggles & Guardrails */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left 7 cols: Transparent Score, Peer Evidence & Interactive Add-Ons */}
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                  {selectedOpportunity.id}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {selectedOpportunity.category.replace('_', ' ')}
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">
                Recommended: {recProduct?.name ?? selectedOpportunity.recommendedSku}
              </h3>
              <p className="text-xs text-slate-500">
                SKU <span className="font-mono">{selectedOpportunity.recommendedSku}</span> ·{' '}
                {recProduct?.division} ·{' '}
                {recProduct?.isRecurring ? 'Recurring Annual ARR' : 'One-Time Hardware/SW'}
              </p>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-medium text-slate-500">
                Prioritisation Score
              </div>
              <div
                className={`text-2xl font-extrabold ${
                  isInsufficient ? 'text-violet-700' : 'text-slate-900'
                }`}
              >
                {isInsufficient ? 'N/A' : `${selectedOpportunity.score}/100`}
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                Confidence: {selectedOpportunity.confidence}
              </div>
            </div>
          </div>

          {/* Insufficient Data Alert */}
          {isInsufficient ? (
            <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs text-violet-900">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="h-4 w-4 text-violet-700" />
                Insufficient Data State (Cohort Support Below Minimum)
              </div>
              <p className="mt-1 text-[11px] text-violet-800">
                Peer cohort size is {selectedOpportunity.peerEvidence.cohortSize} (below minimum
                required support of {policy.minCohortSupport}). Per SolutionPulse governance,
                this opportunity is flagged <code className="rounded bg-violet-100 px-1">INSUFFICIENT_DATA</code>{' '}
                instead of guessing a propensity score.
              </p>
            </div>
          ) : (
            /* 6-Component Transparent Score Breakdown */
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Transparent Weighted Score Decomposition</span>
                <span className="text-[10px] font-normal text-slate-500">
                  Propensity ranking estimate — not a guarantee of purchase
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    label: 'Blueprint Gap',
                    val: selectedOpportunity.scoreBreakdown.blueprintGap,
                    max: 25,
                  },
                  {
                    label: 'Peer-Cohort Attach',
                    val: selectedOpportunity.scoreBreakdown.peerCohortAttach,
                    max: 25,
                  },
                  {
                    label: 'Purchase Recency',
                    val: selectedOpportunity.scoreBreakdown.purchaseRecency,
                    max: 15,
                  },
                  {
                    label: 'Renewal Proximity',
                    val: selectedOpportunity.scoreBreakdown.renewalProximity,
                    max: 15,
                  },
                  {
                    label: 'Segment Relevance',
                    val: selectedOpportunity.scoreBreakdown.segmentRelevance,
                    max: 10,
                  },
                  {
                    label: 'Margin Suitability',
                    val: selectedOpportunity.scoreBreakdown.marginSuitability,
                    max: 10,
                  },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-600">{bar.label}</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {bar.val}/{bar.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${(bar.val / bar.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Peer Evidence & Reason Codes */}
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
            <div className="font-bold text-slate-800">
              Supporting Peer Evidence ({selectedOpportunity.peerEvidence.evidenceWindow})
            </div>
            <p className="mt-1 text-slate-600">
              <span className="font-semibold text-slate-900">
                {selectedOpportunity.peerEvidence.attachCount} of{' '}
                {selectedOpportunity.peerEvidence.cohortSize}
              </span>{' '}
              comparable accounts ({selectedOpportunity.peerEvidence.cohortLabel}) attached
              this component ({selectedOpportunity.peerEvidence.attachRatePct}% cohort attach rate).
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedOpportunity.reasonCodes.map((code) => (
                <span
                  key={code}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  {REASON_LABELS[code] ?? code}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Eligible Add-On / Annuity Toggle (Recalculates Live!) */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <PlusCircle className="h-4 w-4 text-indigo-600" />
                Toggle Eligible Add-Ons &amp; Annuity Attachments (Live Recalculation)
              </div>
            </div>
            {selectedOpportunity.eligibleAddOnSkus.length === 0 ? (
              <p className="mt-1.5 text-[11px] text-slate-500">
                No additional optional add-ons configured for this blueprint slot.
              </p>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                {selectedOpportunity.eligibleAddOnSkus.map((addSku) => {
                  const prod = skuMap.get(addSku);
                  if (!prod) return null;
                  const checked =
                    selectedOpportunity.selectedAddOnSkus.includes(addSku);
                  return (
                    <label
                      key={addSku}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                        checked
                          ? 'border-indigo-500 bg-white shadow-2xs'
                          : 'border-slate-200 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            onToggleAddOn(selectedOpportunity.id, addSku)
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div>
                          <div className="font-semibold text-slate-900">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {prod.sku} · {prod.isRecurring ? 'Annual ARR/AMC' : 'One-Time'} · Margin{' '}
                            {prod.marginPct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs font-bold text-slate-900">
                        {formatInr(prod.unitPriceInr)}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Hard Guardrails, Routing/Split & Live Estimate + Actions */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Layer 1 Guardrails */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck
                  className={`h-4 w-4 ${
                    selectedOpportunity.guardrailPassed
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Layer 1 Hard Guardrails
                </h4>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  selectedOpportunity.guardrailPassed
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {selectedOpportunity.guardrailPassed ? 'ALL PASSED' : 'HARD BLOCK'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-2">
              {selectedOpportunity.guardrails.map((gr) => (
                <div
                  key={gr.id}
                  className={`flex items-start gap-2 rounded-lg border p-2 text-xs ${
                    gr.passed
                      ? 'border-emerald-100 bg-emerald-50/40'
                      : 'border-rose-200 bg-rose-50'
                  }`}
                >
                  {gr.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">{gr.label}</div>
                    <div className="text-[11px] text-slate-600">{gr.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Deal Economics & Routing Split */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Users className="h-4 w-4 text-indigo-600" />
              Live Estimate &amp; Deterministic Routing
            </h4>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-[11px] text-slate-500">One-Time Estimate</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatInr(quote.oneTimeRevenueInr)}
                </div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2.5">
                <div className="text-[11px] text-emerald-700">
                  Recurring ARR / AMC
                </div>
                <div className="mt-0.5 text-sm font-bold text-emerald-900">
                  {formatInr(quote.recurringArrInr)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-[11px] text-slate-500">Blended Gross Margin</div>
                <div
                  className={`mt-0.5 text-sm font-bold ${
                    quote.passesMarginGuardrail
                      ? 'text-slate-900'
                      : 'text-rose-600'
                  }`}
                >
                  {formatPct(quote.blendedMarginPct)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-[11px] text-slate-500">Total Deal Value</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatInr(quote.totalDealValueInr)}
                </div>
              </div>
            </div>

            {/* Ownership & 70/30 Split */}
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  Lead Owner ({policy.leadSplitPct}%)
                </span>
                <span className="font-semibold text-slate-900">
                  {leadOwner?.name ?? selectedOpportunity.leadOwnerId} ·{' '}
                  {formatInr(quote.leadOwnerCreditInr)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  Specialist ({policy.collaboratorSplitPct}%)
                </span>
                <span className="font-semibold text-slate-900">
                  {collaborator?.name ?? selectedOpportunity.collaboratorId} ·{' '}
                  {formatInr(quote.collaboratorCreditInr)}
                </span>
              </div>
              <p className="mt-1.5 text-[10px] text-slate-500">
                *{policy.leadSplitPct}/{policy.collaboratorSplitPct} attribution &amp;{' '}
                {policy.slaHoursLimit}h SLA are proposed demo policies requiring company approval.
              </p>
            </div>

            {selectedOpportunity.slaBreached && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  SLA breached ({selectedOpportunity.slaElapsedHours}h &gt;{' '}
                  {selectedOpportunity.slaLimitHours}h) — escalated &amp; reassigned to{' '}
                  <strong>{leadOwner?.name}</strong>.
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={!canAccept}
                onClick={() => onAcceptOpportunity(selectedOpportunity.id)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  canAccept
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'cursor-not-allowed bg-slate-100 text-slate-400'
                }`}
              >
                {selectedOpportunity.status === 'OPEN'
                  ? 'Accept Opportunity'
                  : `Status: ${selectedOpportunity.status}`}
              </button>

              <button
                type="button"
                disabled={!canQuote}
                onClick={onOpenQuoteDrawer}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  canQuote
                    ? 'bg-slate-900 text-amber-300 hover:bg-slate-800'
                    : 'cursor-not-allowed bg-slate-100 text-slate-400'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                {selectedOpportunity.status === 'QUOTED'
                  ? 'View Draft Quote'
                  : 'Open Quote Drawer'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
