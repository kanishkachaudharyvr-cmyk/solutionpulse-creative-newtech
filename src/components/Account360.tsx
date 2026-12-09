import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  FileText,
  HelpCircle,
  Layers,
  Lock,
  MessageSquare,
  Network,
  PlusCircle,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Account,
  ContractAnnuity,
  CustomerInteraction,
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
import { optimizeSolutionBundle } from '../engine/solutionGraph';
import { formatInr, formatInrCompact, formatPct } from '../engine/formatters';

interface Account360Props {
  account: Account;
  allAccounts: Account[];
  selectedOpportunity: Opportunity;
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  interactions: CustomerInteraction[];
  blueprints: SolutionBlueprint[];
  catalog: ProductSku[];
  reps: SalesRep[];
  policy: PolicyConfig;
  onSelectAccount: (accountId: string) => void;
  onToggleAddOn: (opportunityId: string, sku: string) => void;
  onAcceptOpportunity: (opportunityId: string) => void;
  onOpenQuoteDrawer: () => void;
  onMoveToNegotiation: (opportunityId: string) => void;
  onCloseOpportunity: (
    opportunityId: string,
    outcome: 'WON' | 'LOST' | 'DISMISSED',
    reason?: string,
  ) => void;
  onRecordInvoice: (opportunityId: string) => void;
  onVerifyUnknownField: (accountId: string, field: string) => void;
}

const REASON_LABELS: Record<string, string> = {
  BLUEPRINT_GAP: 'Blueprint Slot Gap',
  PEER_COHORT_ATTACH: 'Bayesian Cohort Attach',
  RENEWAL_PROXIMITY: 'Renewal Window (<45d)',
  RECENT_HARDWARE_BUY: 'Recent Anchor Hardware Buy',
  ANNUITY_ATTACH: 'Recurring ARR / AMC Attach',
  MARGIN_OPTIMAL: 'Above-Floor Gross Margin',
  INTERACTION_SIGNAL: 'Customer Interaction Signal',
  CROSS_BLUEPRINT_SUPPORT: 'Multi-Blueprint Support',
  INSUFFICIENT_COHORT: 'Insufficient Cohort Support',
};

export const Account360: React.FC<Account360Props> = ({
  account,
  allAccounts,
  selectedOpportunity,
  orderLines,
  contracts,
  interactions,
  blueprints,
  catalog,
  reps,
  policy,
  onSelectAccount,
  onToggleAddOn,
  onAcceptOpportunity,
  onOpenQuoteDrawer,
  onMoveToNegotiation,
  onCloseOpportunity,
  onRecordInvoice,
  onVerifyUnknownField,
}) => {
  const [lossReasonInput, setLossReasonInput] = useState<string>(
    'Customer deferred budget to next quarter',
  );
  const [showLossPrompt, setShowLossPrompt] = useState<boolean>(false);

  const installed = computeInstalledBase(account, orderLines, contracts, catalog);
  const blueprintEvals = evaluateAccountBlueprints(account, blueprints, installed);
  const primaryBlueprintEval = blueprintEvals.find(
    (b) => b.blueprint.id === selectedOpportunity.blueprintId,
  );

  const optimizedBundle = useMemo(() => {
    if (!primaryBlueprintEval) return null;
    return optimizeSolutionBundle(
      account,
      primaryBlueprintEval.blueprint,
      catalog,
      installed,
      policy,
    );
  }, [account, primaryBlueprintEval, catalog, installed, policy]);

  const skuMap = new Map(catalog.map((p) => [p.sku, p]));
  const repMap = new Map(reps.map((r) => [r.id, r]));

  const recProduct = skuMap.get(selectedOpportunity.recommendedSku);
  const leadOwner = repMap.get(selectedOpportunity.leadOwnerId);
  const collaborator = repMap.get(selectedOpportunity.collaboratorId);
  const quote = calculateQuoteSummary(selectedOpportunity, catalog, policy);

  const accountInteractions = interactions.filter(
    (i) => i.accountId === account.id,
  );
  const childAccounts = allAccounts.filter((a) => a.parentId === account.id);
  const parentAccount = account.parentId
    ? allAccounts.find((a) => a.id === account.parentId)
    : undefined;

  const isInsufficient = selectedOpportunity.status === 'INSUFFICIENT_DATA';
  const canAccept =
    (selectedOpportunity.status === 'ASSIGNED' ||
      selectedOpportunity.status === 'DETECTED' ||
      selectedOpportunity.status === 'REASSIGNED') &&
    selectedOpportunity.guardrailPassed &&
    !isInsufficient;
  const canQuote =
    selectedOpportunity.guardrailPassed &&
    !isInsufficient &&
    selectedOpportunity.status !== 'SUPPRESSED_DUPLICATE' &&
    selectedOpportunity.status !== 'BLOCKED_GUARDRAIL' &&
    selectedOpportunity.status !== 'DEFERRED_CAPACITY';

  const walletShareProxyPct = account.estimatedItBudgetInr
    ? Math.round((account.annualSpendInr / account.estimatedItBudgetInr) * 100)
    : null;

  return (
    <section className="flex flex-col gap-4">
      {/* Account 360 Header Card */}
      <div className="rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Building2 className="h-5 w-5 text-[#ccf381]" />
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                {account.name}
              </h2>
              <span className="rounded-full bg-[#ccf381]/15 px-2.5 py-0.5 text-xs font-semibold text-[#ccf381]">
                {account.segment}
              </span>
              <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-2.5 py-0.5 text-xs font-medium text-[#a1a1aa]">
                {account.industry}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#a1a1aa]">
              <span>ID: {account.id}</span>
              <span>Region: {account.region}</span>
              <span className="text-white">
                Captured Spend: {formatInr(account.annualSpendInr)}/yr
              </span>
              <span className="inline-flex items-center gap-1">
                <Database className="h-3.5 w-3.5 text-[#ccf381]" />
                {account.lineageSource} ({account.dataCompletenessPct}% · Synced{' '}
                {selectedOpportunity.dataFreshnessDays}d ago)
              </span>
            </div>

            {/* Wallet-Share Integrity Indicator */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
              {walletShareProxyPct !== null ? (
                <span className="rounded-full border border-[#7928ca]/40 bg-[#7928ca]/15 px-3 py-1 font-medium text-purple-200">
                  Est. Wallet-Share Proxy: <strong className="text-white">{walletShareProxyPct}%</strong> of{' '}
                  {formatInrCompact(account.estimatedItBudgetInr!)} ({account.estimatedItBudgetSource})
                </span>
              ) : (
                <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-1 text-[#a1a1aa]">
                  Total IT spend unavailable — tracking proxy KPIs (Captured Spend, Completeness, ARR/Account)
                </span>
              )}
            </div>

            {/* Parent / Child Hierarchy Pills */}
            {(parentAccount || childAccounts.length > 0) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                {parentAccount && (
                  <button
                    type="button"
                    onClick={() => onSelectAccount(parentAccount.id)}
                    className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-1 text-[11px] font-medium text-white hover:border-[#ccf381]"
                  >
                    Parent Account: {parentAccount.name} →
                  </button>
                )}
                {childAccounts.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectAccount(child.id)}
                    className="rounded-full border border-[#ccf381]/30 bg-[#ccf381]/10 px-3 py-1 text-[11px] font-medium text-[#ccf381] hover:bg-[#ccf381]/20"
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
              className="text-[11px] font-semibold text-[#a1a1aa]"
            >
              Inspect Account 360 (15 Synthetic Accounts)
            </label>
            <select
              id="account-360-select"
              value={account.id}
              onChange={(e) => onSelectAccount(e.target.value)}
              className="rounded-xl border border-[#262626] bg-[#0a0a0a] px-3 py-2 text-xs font-semibold text-white focus:border-[#ccf381] focus:outline-none"
            >
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id} className="bg-[#121212] text-white">
                  {acc.name} ({acc.segment})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Unknown Field Warning + Manual Verification */}
        {account.unknownFields.some((u) => !u.verified) && (
          <div className="mt-4 rounded-2xl border border-[#7928ca]/50 bg-[#7928ca]/15 p-3.5 text-xs text-white">
            <div className="flex items-center gap-1.5 font-bold text-[#ccf381]">
              <HelpCircle className="h-4 w-4" />
              Unknown Data Field Detected — Not Treated as Missing Product
            </div>
            {account.unknownFields
              .filter((uf) => !uf.verified)
              .map((uf) => (
                <div
                  key={uf.field}
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/85"
                >
                  <span>
                    <code className="rounded bg-[#262626] px-1.5 py-0.5 font-semibold text-[#ccf381]">
                      {uf.field}
                    </code>{' '}
                    ({uf.blueprintId} · {uf.slotId}): {uf.reason}
                  </span>
                  <button
                    type="button"
                    onClick={() => onVerifyUnknownField(account.id, uf.field)}
                    className="rounded-full border border-[#ccf381]/40 bg-[#ccf381] px-3 py-1 text-[11px] font-bold text-black hover:scale-105"
                  >
                    Mark Rep-Verified (Confirmed Missing)
                  </button>
                </div>
              ))}
          </div>
        )}

        {/* Installed Base & Order Ledger */}
        <div className="mt-4 border-t border-[#262626] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-wider text-[#a1a1aa] uppercase">
              Verified Installed Base ({installed.validOrders.length} Valid Orders ·{' '}
              {installed.activeContractSkus.size + installed.expiringContractSkus.size}{' '}
              Contracts)
            </h3>
            {installed.flaggedOrders.length > 0 && (
              <span className="rounded-full bg-[#FF6B35]/20 px-2.5 py-0.5 text-[11px] font-semibold text-orange-300">
                {installed.flaggedOrders.length} Flagged/Unverified Isolated
              </span>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {Array.from(installed.validInstalledSkus).map((skuCode) => {
              const p = skuMap.get(skuCode);
              const isExpiring = installed.expiringContractSkus.has(skuCode);
              return (
                <div
                  key={skuCode}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                    isExpiring
                      ? 'border-[#FF6B35]/50 bg-[#FF6B35]/15 text-orange-200'
                      : 'border-[#ccf381]/30 bg-[#ccf381]/10 text-[#ccf381]'
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      isExpiring ? 'text-[#FF6B35]' : 'text-[#ccf381]'
                    }`}
                  />
                  <div>
                    <span className="font-semibold text-white">{p?.name ?? skuCode}</span>
                    <span className="ml-1.5 font-mono text-[10px] opacity-80">
                      {skuCode}
                    </span>
                    {isExpiring && (
                      <span className="ml-1.5 rounded bg-[#FF6B35] px-1.5 py-0.5 text-[10px] font-bold text-black">
                        EXPIRING SOON
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Customer Interaction History */}
        <div className="mt-4 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#a1a1aa] uppercase">
              <MessageSquare className="h-3.5 w-3.5 text-[#ccf381]" />
              Customer Interaction Signals ({accountInteractions.length})
            </h3>
          </div>
          {accountInteractions.length === 0 ? (
            <p className="mt-1.5 text-[11px] text-[#a1a1aa]">
              No recent CRM meetings, enquiries, or objections logged for this account.
            </p>
          ) : (
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {accountInteractions.map((intr) => (
                <div
                  key={intr.id}
                  className={`rounded-2xl border p-3 text-xs ${
                    intr.signalImpact === 'OBJECTION_HOLD'
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : intr.signalImpact === 'BOOST'
                        ? 'border-[#ccf381]/40 bg-[#ccf381]/10'
                        : 'border-[#262626] bg-[#0a0a0a]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span className="text-[#a1a1aa] uppercase">
                      {intr.type.replace('_', ' ')} · {intr.date}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        intr.signalImpact === 'OBJECTION_HOLD'
                          ? 'bg-rose-500 text-white'
                          : intr.signalImpact === 'BOOST'
                            ? 'bg-[#ccf381] text-black'
                            : 'bg-[#262626] text-white/80'
                      }`}
                    >
                      {intr.signalImpact}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-white/90">
                    {intr.summary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Primary Blueprint Completeness & Constraint-Aware Graph Optimizer */}
      {primaryBlueprintEval && (
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#ccf381]" />
              <h3 className="font-display text-sm font-bold text-white">
                Solution Blueprint: {primaryBlueprintEval.blueprint.id} —{' '}
                {primaryBlueprintEval.blueprint.name}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#a1a1aa]">
                Blueprint Completeness:
              </span>
              <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-black">
                {primaryBlueprintEval.completenessPct}% (
                {primaryBlueprintEval.installedCount}/
                {primaryBlueprintEval.blueprint.slots.length -
                  primaryBlueprintEval.unknownCount}{' '}
                known slots)
              </span>
            </div>
          </div>
          <p className="mt-1 text-xs text-[#a1a1aa]">
            {primaryBlueprintEval.blueprint.description}
          </p>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {primaryBlueprintEval.slotEvaluations.map((ev) => {
              const slotProduct = skuMap.get(ev.slot.primarySku);
              const isPrimaryGap =
                ev.slot.slotId === selectedOpportunity.primaryGapSlotId;
              return (
                <div
                  key={ev.slot.slotId}
                  className={`rounded-2xl border p-3.5 ${
                    ev.state === 'INSTALLED'
                      ? 'border-[#ccf381]/30 bg-[#ccf381]/10'
                      : ev.state === 'UNKNOWN_DATA'
                        ? 'border-[#7928ca]/40 bg-[#7928ca]/15'
                        : isPrimaryGap
                          ? 'border-[#ccf381] bg-[#1d1d1d] ring-1 ring-[#ccf381]/40'
                          : 'border-[#FF6B35]/40 bg-[#FF6B35]/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold tracking-wider text-[#a1a1aa] uppercase">
                      {ev.slot.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        ev.state === 'INSTALLED'
                          ? 'bg-[#ccf381]/20 text-[#ccf381]'
                          : ev.state === 'UNKNOWN_DATA'
                            ? 'bg-[#7928ca] text-white'
                            : isPrimaryGap
                              ? 'bg-[#ccf381] text-black'
                              : 'bg-[#FF6B35] text-black'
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
                  <div className="mt-2 text-xs font-bold text-white">
                    {ev.slot.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-white/75">
                    {slotProduct?.name ?? ev.slot.primarySku}
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] text-[#a1a1aa]">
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

          {optimizedBundle && optimizedBundle.selectedSkus.length > 0 && (
            <div className="mt-3.5 rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#ccf381]">
                  <Network className="h-4 w-4" />
                  Graph-Optimized Compliant Bundle ({optimizedBundle.completenessBeforePct}% →{' '}
                  {optimizedBundle.completenessAfterPct}% completeness)
                </div>
                <div className="font-mono text-[11px] font-bold text-white">
                  1-Time {formatInrCompact(optimizedBundle.oneTimeInr)} + ARR{' '}
                  {formatInrCompact(optimizedBundle.arrInr)} · Margin{' '}
                  {formatPct(optimizedBundle.blendedMarginPct)}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {optimizedBundle.selectedSkus.map((p) => (
                  <span
                    key={p.sku}
                    className="rounded-full border border-[#262626] bg-[#1a1a1a] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white"
                  >
                    {p.sku} ({p.marginPct}%)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Explainable Opportunity Recommendation, Guardrails & Lifecycle */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left 7 cols */}
        <div className="flex flex-col gap-4 rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#ccf381] px-2.5 py-0.5 font-mono text-xs font-bold text-black">
                  {selectedOpportunity.id}
                </span>
                <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-2.5 py-0.5 text-[11px] font-semibold text-white/80">
                  {selectedOpportunity.category.replace('_', ' ')}
                </span>
                {selectedOpportunity.supportingBlueprintIds.length > 1 && (
                  <span className="rounded-full bg-[#7928ca]/30 px-2.5 py-0.5 text-[10px] font-semibold text-purple-200">
                    Supports {selectedOpportunity.supportingBlueprintIds.join(' + ')}
                  </span>
                )}
              </div>
              <h3 className="font-display mt-2 text-base font-bold text-white sm:text-lg">
                Recommended: {recProduct?.name ?? selectedOpportunity.recommendedSku}
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                SKU <span className="font-mono text-white">{selectedOpportunity.recommendedSku}</span> ·{' '}
                {recProduct?.division} · Key:{' '}
                <span className="font-mono">{selectedOpportunity.canonicalKey}</span>
              </p>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Prioritisation Score
              </div>
              <div
                className={`font-display text-3xl font-bold ${
                  isInsufficient
                    ? 'text-violet-400'
                    : 'bg-gradient-to-br from-[#7928ca] to-[#ff0080] bg-clip-text text-transparent'
                }`}
              >
                {isInsufficient ? 'N/A' : `${selectedOpportunity.score}/100`}
              </div>
              <div className="text-[10px] font-semibold text-[#a1a1aa]">
                Confidence: {selectedOpportunity.confidence}
              </div>
            </div>
          </div>

          {isInsufficient ? (
            <div className="rounded-2xl border border-[#7928ca]/50 bg-[#7928ca]/15 p-3.5 text-xs text-white">
              <div className="font-bold text-purple-200">
                Insufficient Data State (Cohort Support Below Minimum)
              </div>
              <p className="mt-1 text-[11px] text-white/80">
                Observed peer cohort size is {selectedOpportunity.peerEvidence.cohortSize}{' '}
                (&lt; minimum {policy.minCohortSupport}). Bayesian smoothed attach is{' '}
                {selectedOpportunity.peerEvidence.attachRatePct}% under Beta(
                {selectedOpportunity.peerEvidence.priorAlpha},
                {selectedOpportunity.peerEvidence.priorBeta}) prior, so SolutionPulse abstains.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-white">
                <span>Transparent Weighted Score Decomposition</span>
                <span className="text-[10px] font-normal text-[#a1a1aa]">
                  Ranking score only — not a calibrated purchase probability
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  {
                    label: 'Blueprint Gap',
                    val: selectedOpportunity.scoreBreakdown.blueprintGap,
                    max: policy.weights.blueprintGap,
                    color: '#ccf381',
                  },
                  {
                    label: 'Bayesian Peer Attach',
                    val: selectedOpportunity.scoreBreakdown.peerCohortAttach,
                    max: policy.weights.peerCohortAttach,
                    color: '#61DAFB',
                  },
                  {
                    label: 'Purchase Recency',
                    val: selectedOpportunity.scoreBreakdown.purchaseRecency,
                    max: policy.weights.purchaseRecency,
                    color: '#FF6B35',
                  },
                  {
                    label: 'Renewal Proximity',
                    val: selectedOpportunity.scoreBreakdown.renewalProximity,
                    max: policy.weights.renewalProximity,
                    color: '#7928ca',
                  },
                  {
                    label: 'Segment Relevance',
                    val: selectedOpportunity.scoreBreakdown.segmentRelevance,
                    max: policy.weights.segmentRelevance,
                    color: '#ccf381',
                  },
                  {
                    label: 'Margin Suitability',
                    val: selectedOpportunity.scoreBreakdown.marginSuitability,
                    max: policy.weights.marginSuitability,
                    color: '#06B6D4',
                  },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#a1a1aa]">{bar.label}</span>
                      <span className="font-mono font-semibold text-white">
                        {bar.val}/{bar.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (bar.val / Math.max(1, bar.max)) * 100)}%`,
                          backgroundColor: bar.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {(selectedOpportunity.scoreBreakdown.interactionSignal ?? 0) > 0 && (
                <div className="mt-2.5 text-[11px] font-semibold text-[#ccf381]">
                  +{selectedOpportunity.scoreBreakdown.interactionSignal} pts Customer Interaction Boost (Meeting / Demo / Requirement)
                </div>
              )}
            </div>
          )}

          {/* Bayesian Peer Evidence & Traceability */}
          <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5 text-xs">
            <div className="flex items-center justify-between font-bold text-white">
              <span>
                Traceable Peer Evidence ({selectedOpportunity.peerEvidence.evidenceWindow})
              </span>
              <span className="rounded-full bg-[#262626] px-2.5 py-0.5 font-mono text-[10px] text-[#ccf381]">
                Strength: {selectedOpportunity.peerEvidence.evidenceStrength}
              </span>
            </div>
            <p className="mt-1.5 text-white/80">
              Observed{' '}
              <strong className="text-white">
                {selectedOpportunity.peerEvidence.attachCount} of{' '}
                {selectedOpportunity.peerEvidence.cohortSize}
              </strong>{' '}
              ({selectedOpportunity.peerEvidence.rawAttachRatePct}% raw) comparable accounts (
              {selectedOpportunity.peerEvidence.cohortLabel}).{' '}
              <strong className="text-[#ccf381]">
                Bayesian Smoothed: {selectedOpportunity.peerEvidence.attachRatePct}%
              </strong>{' '}
              [Beta({selectedOpportunity.peerEvidence.priorAlpha},
              {selectedOpportunity.peerEvidence.priorBeta}) prior].
            </p>
            <div className="mt-1.5 font-mono text-[10px] text-[#a1a1aa]">
              Traceable peer IDs:{' '}
              {selectedOpportunity.peerEvidence.sourceRecordIds.slice(0, 6).join(', ')}
              {selectedOpportunity.peerEvidence.sourceRecordIds.length > 6
                ? ` (+${selectedOpportunity.peerEvidence.sourceRecordIds.length - 6} more)`
                : ''}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {selectedOpportunity.reasonCodes.map((code) => (
                <span
                  key={code}
                  className="rounded-full border border-[#262626] bg-[#1a1a1a] px-2.5 py-0.5 text-[10px] font-semibold text-white/85"
                >
                  {REASON_LABELS[code] ?? code}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Eligible Add-On Toggle */}
          <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#ccf381]">
              <PlusCircle className="h-4 w-4" />
              Toggle Eligible Add-Ons &amp; Annuity Attachments (Live Recalculation)
            </div>
            {selectedOpportunity.eligibleAddOnSkus.length === 0 ? (
              <p className="mt-1.5 text-[11px] text-[#a1a1aa]">
                No additional optional add-ons configured for this blueprint slot.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-col gap-2">
                {selectedOpportunity.eligibleAddOnSkus.map((addSku) => {
                  const prod = skuMap.get(addSku);
                  if (!prod) return null;
                  const checked =
                    selectedOpportunity.selectedAddOnSkus.includes(addSku);
                  return (
                    <label
                      key={addSku}
                      className={`flex cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs transition ${
                        checked
                          ? 'border-[#ccf381] bg-[#1a1a1a]'
                          : 'border-[#262626] bg-[#121212] hover:border-[#404040]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            onToggleAddOn(selectedOpportunity.id, addSku)
                          }
                          className="h-4 w-4 rounded border-[#404040] accent-[#ccf381]"
                        />
                        <div>
                          <div className="font-semibold text-white">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-[#a1a1aa]">
                            {prod.sku} · {prod.isRecurring ? 'Annual ARR/AMC' : 'One-Time'} · Margin{' '}
                            {prod.marginPct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs font-bold text-[#ccf381]">
                        {formatInr(prod.unitPriceInr)}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Hard Guardrails, Lifecycle Economics & Closed-Revenue Controls */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Layer 1 Guardrails */}
          <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck
                  className={`h-4 w-4 ${
                    selectedOpportunity.guardrailPassed
                      ? 'text-[#ccf381]'
                      : 'text-rose-400'
                  }`}
                />
                <h4 className="text-xs font-bold tracking-wider text-white uppercase">
                  Layer 1 Hard Guardrails (6 Checks)
                </h4>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  selectedOpportunity.guardrailPassed
                    ? 'bg-[#ccf381] text-black'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {selectedOpportunity.guardrailPassed ? 'ALL PASSED' : 'HARD BLOCK'}
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {selectedOpportunity.guardrails.map((gr) => (
                <div
                  key={gr.id}
                  className={`flex items-start gap-2 rounded-2xl border p-2.5 text-xs ${
                    gr.passed
                      ? 'border-[#262626] bg-[#0a0a0a]'
                      : 'border-rose-500/40 bg-rose-500/10'
                  }`}
                >
                  {gr.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ccf381]" />
                  ) : (
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                  <div>
                    <div className="font-semibold text-white">{gr.label}</div>
                    <div className="text-[11px] text-[#a1a1aa]">{gr.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Revenue Lifecycle & Closed-Revenue Controls */}
          <div className="rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-4 sm:p-5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-white uppercase">
              <Users className="h-4 w-4 text-[#ccf381]" />
              Revenue Lifecycle &amp; Deterministic Routing
            </h4>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
                <div className="text-[11px] text-[#a1a1aa]">Forecast One-Time</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white">
                  {formatInr(quote.oneTimeRevenueInr)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3">
                <div className="text-[11px] text-[#ccf381]">
                  Forecast ARR / AMC
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#ccf381]">
                  {formatInr(quote.recurringArrInr)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
                <div className="text-[11px] text-[#a1a1aa]">Quoted Value</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-purple-300">
                  {selectedOpportunity.quotedOneTimeInr !== undefined
                    ? formatInr(
                        (selectedOpportunity.quotedOneTimeInr ?? 0) +
                          (selectedOpportunity.quotedArrInr ?? 0),
                      )
                    : 'Not Quoted Yet'}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-3 text-black">
                <div className="text-[11px] font-semibold text-black/60">Invoice Realized</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-black">
                  {selectedOpportunity.invoiceRef
                    ? formatInr(
                        selectedOpportunity.realizedOneTimeInr +
                          selectedOpportunity.realizedArrInr,
                      )
                    : '₹0 (Unsettled)'}
                </div>
              </div>
            </div>

            {/* Ownership & Credit Split */}
            <div className="mt-3 rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#a1a1aa]">
                  Lead ({policy.leadSplitPct}%)
                </span>
                <span className="font-semibold text-white">
                  {leadOwner?.name ?? selectedOpportunity.leadOwnerId} ·{' '}
                  {formatInr(quote.leadOwnerCreditInr)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[#a1a1aa]">
                  Specialist ({policy.collaboratorSplitPct}%)
                </span>
                <span className="font-semibold text-white">
                  {collaborator?.name ?? selectedOpportunity.collaboratorId} ·{' '}
                  {formatInr(quote.collaboratorCreditInr)}
                </span>
              </div>
              <div className="mt-1.5 text-[10px] text-[#a1a1aa]">
                Blended Margin: <strong className="text-[#ccf381]">{formatPct(quote.blendedMarginPct)}</strong> · Proposed demo split policy
              </div>
            </div>

            {selectedOpportunity.slaBreached && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#FF6B35]/50 bg-[#FF6B35]/15 p-3 text-xs text-orange-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF6B35]" />
                <span>
                  SLA breached ({selectedOpportunity.slaElapsedHours}h &gt;{' '}
                  {selectedOpportunity.slaLimitHours}h) — reassigned to{' '}
                  <strong className="text-white">{leadOwner?.name}</strong>.
                </span>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={!canAccept}
                onClick={() => onAcceptOpportunity(selectedOpportunity.id)}
                className={`flex-1 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                  canAccept
                    ? 'bg-[#ccf381] text-black hover:scale-105'
                    : 'cursor-not-allowed bg-[#262626] text-[#a1a1aa]'
                }`}
              >
                {canAccept
                  ? 'Accept Opportunity'
                  : `Status: ${selectedOpportunity.status}`}
              </button>

              <button
                type="button"
                disabled={!canQuote}
                onClick={onOpenQuoteDrawer}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                  canQuote
                    ? 'bg-white text-black hover:bg-[#ccf381]'
                    : 'cursor-not-allowed bg-[#262626] text-[#a1a1aa]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                {selectedOpportunity.status === 'QUOTED' ||
                selectedOpportunity.status === 'NEGOTIATION' ||
                selectedOpportunity.status === 'WON'
                  ? 'View Draft Quote'
                  : 'Open Quote Drawer'}
              </button>
            </div>

            {/* Closed-Revenue Lifecycle Progression */}
            {(selectedOpportunity.status === 'QUOTED' ||
              selectedOpportunity.status === 'NEGOTIATION' ||
              selectedOpportunity.status === 'WON') && (
              <div className="mt-3 rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3 text-xs">
                <div className="font-bold text-white">
                  Closed-Revenue Lifecycle Progression
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedOpportunity.status === 'QUOTED' && (
                    <button
                      type="button"
                      onClick={() => onMoveToNegotiation(selectedOpportunity.id)}
                      className="rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/25"
                    >
                      Move to Negotiation
                    </button>
                  )}
                  {(selectedOpportunity.status === 'QUOTED' ||
                    selectedOpportunity.status === 'NEGOTIATION') && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onCloseOpportunity(selectedOpportunity.id, 'WON')
                        }
                        className="rounded-full bg-[#ccf381] px-3 py-1.5 text-[11px] font-bold text-black hover:scale-105"
                      >
                        Mark Closed-WON
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLossPrompt((v) => !v)}
                        className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                      >
                        Mark LOST
                      </button>
                    </>
                  )}
                  {selectedOpportunity.status === 'WON' &&
                    !selectedOpportunity.invoiceRef && (
                      <button
                        type="button"
                        onClick={() => onRecordInvoice(selectedOpportunity.id)}
                        className="rounded-full bg-gradient-to-r from-[#FF6B35] to-[#F7931E] px-3.5 py-1.5 text-[11px] font-bold text-black hover:scale-105"
                      >
                        Record ERP Invoice Settlement (Realize Revenue)
                      </button>
                    )}
                  {selectedOpportunity.invoiceRef && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#ccf381]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Settled via {selectedOpportunity.invoiceRef} (
                      {formatPct(selectedOpportunity.realizedGrossMarginPct ?? 0)}{' '}
                      realized margin)
                    </div>
                  )}
                </div>

                {showLossPrompt && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={lossReasonInput}
                      onChange={(e) => setLossReasonInput(e.target.value)}
                      className="flex-1 rounded-xl border border-[#262626] bg-[#121212] px-2.5 py-1 text-[11px] text-white"
                      placeholder="Loss reason..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onCloseOpportunity(
                          selectedOpportunity.id,
                          'LOST',
                          lossReasonInput,
                        );
                        setShowLossPrompt(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <XCircle className="h-3 w-3" />
                      Confirm Lost
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
