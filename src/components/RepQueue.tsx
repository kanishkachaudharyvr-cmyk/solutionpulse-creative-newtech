import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Account,
  Opportunity,
  PolicyConfig,
  ProductSku,
  SalesRep,
  SolutionBlueprint,
} from '../types/domain';
import { formatInrCompact } from '../engine/formatters';
import { calculateQuoteSummary } from '../engine/opportunityEngine';

interface RepQueueProps {
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
  selectedOpportunityId: string;
  onSelectOpportunity: (id: string) => void;
  onAcceptOpportunity: (id: string) => void;
  onPromoteDeferred?: (id: string) => void;
  accounts: Account[];
  catalog: ProductSku[];
  blueprints: SolutionBlueprint[];
  reps: SalesRep[];
  policy: PolicyConfig;
}

const STATUS_BADGE: Record<Opportunity['status'], { label: string; cls: string }> = {
  DETECTED: { label: 'Detected', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  ASSIGNED: { label: 'Assigned', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  ACCEPTED: { label: 'Accepted', cls: 'bg-[#7928ca]/25 text-purple-200 border-[#7928ca]/50' },
  QUOTED: { label: 'Quoted', cls: 'bg-[#ccf381]/15 text-[#ccf381] border-[#ccf381]/40' },
  NEGOTIATION: { label: 'Negotiation', cls: 'bg-teal-500/15 text-teal-300 border-teal-500/30' },
  WON: { label: 'Closed WON', cls: 'bg-[#ccf381] text-black border-[#ccf381]' },
  LOST: { label: 'Closed LOST', cls: 'bg-[#262626] text-[#a1a1aa] border-[#404040]' },
  EXPIRED: { label: 'Expired', cls: 'bg-[#262626] text-[#a1a1aa] border-[#404040]' },
  DISMISSED: { label: 'Dismissed', cls: 'bg-[#262626] text-[#a1a1aa] border-[#404040]' },
  ESCALATED: { label: 'Escalated', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  REASSIGNED: { label: 'Reassigned (SLA)', cls: 'bg-[#FF6B35]/20 text-orange-300 border-[#FF6B35]/40' },
  BLOCKED_GUARDRAIL: { label: 'Blocked (Guardrail)', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  SUPPRESSED_DUPLICATE: { label: 'Suppressed Dup', cls: 'bg-[#262626] text-[#a1a1aa] border-[#404040]' },
  INSUFFICIENT_DATA: { label: 'Insufficient Data', cls: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  DEFERRED_CAPACITY: { label: 'Deferred Backlog', cls: 'bg-[#FF6B35]/15 text-orange-300 border-[#FF6B35]/30' },
};

export const RepQueue: React.FC<RepQueueProps> = ({
  opportunities,
  suppressedDuplicates,
  selectedOpportunityId,
  onSelectOpportunity,
  onAcceptOpportunity,
  onPromoteDeferred,
  accounts,
  catalog,
  blueprints,
  reps,
  policy,
}) => {
  const [selectedRepFilter, setSelectedRepFilter] = useState<string>('REP-01');
  const [showDeferred, setShowDeferred] = useState<boolean>(false);
  const [showExceptions, setShowExceptions] = useState<boolean>(false);

  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const blueprintMap = new Map(blueprints.map((b) => [b.id, b]));
  const skuMap = new Map(catalog.map((s) => [s.sku, s]));
  const repMap = new Map(reps.map((r) => [r.id, r]));

  const repFiltered = opportunities.filter((o) =>
    selectedRepFilter === 'ALL' ? true : o.leadOwnerId === selectedRepFilter,
  );

  const activeQueueCandidates = repFiltered.filter(
    (o) =>
      o.status !== 'BLOCKED_GUARDRAIL' &&
      o.status !== 'INSUFFICIENT_DATA' &&
      o.status !== 'SUPPRESSED_DUPLICATE' &&
      o.status !== 'DEFERRED_CAPACITY',
  );
  const topFiveQueue = activeQueueCandidates.slice(0, policy.maxQueueItemsPerRep);
  const deferredItems = repFiltered.filter(
    (o) => o.status === 'DEFERRED_CAPACITY',
  );

  const exceptionItems = [
    ...repFiltered.filter(
      (o) =>
        o.status === 'BLOCKED_GUARDRAIL' || o.status === 'INSUFFICIENT_DATA',
    ),
    ...suppressedDuplicates.filter((o) =>
      selectedRepFilter === 'ALL' ? true : o.leadOwnerId === selectedRepFilter,
    ),
  ];

  return (
    <aside className="flex flex-col gap-3.5">
      <div className="rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#ccf381]" />
              <h2 className="font-display text-sm font-bold text-white">
                Prioritised Rep Queue
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-[#a1a1aa]">
              Capped at {policy.maxQueueItemsPerRep} active items · Overflow in Deferred Backlog
            </p>
          </div>
          <span className="rounded-full bg-[#ccf381] px-2.5 py-0.5 font-mono text-[11px] font-bold text-black">
            {topFiveQueue.length} / {policy.maxQueueItemsPerRep}
          </span>
        </div>

        {/* Rep Filter */}
        <div className="mt-3 flex items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-[#a1a1aa]" />
          <select
            aria-label="Filter queue by lead salesperson"
            value={selectedRepFilter}
            onChange={(e) => setSelectedRepFilter(e.target.value)}
            className="w-full rounded-xl border border-[#262626] bg-[#0a0a0a] px-3 py-2 text-xs font-medium text-white focus:border-[#ccf381] focus:outline-none"
          >
            {reps
              .filter((r) => !r.isSpecialist)
              .map((rep) => (
                <option key={rep.id} value={rep.id} className="bg-[#121212] text-white">
                  {rep.name} ({rep.region})
                </option>
              ))}
            <option value="ALL" className="bg-[#121212] text-white">
              All Lead Reps (Top {policy.maxQueueItemsPerRep})
            </option>
          </select>
        </div>

        {/* Max 5 Queue List */}
        <div className="mt-3.5 flex flex-col gap-2.5">
          {topFiveQueue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#262626] p-4 text-center text-xs text-[#a1a1aa]">
              No active opportunities match this filter.
            </div>
          ) : (
            topFiveQueue.map((opp) => {
              const acc = accountMap.get(opp.accountId);
              const bp = blueprintMap.get(opp.blueprintId);
              const sku = skuMap.get(opp.recommendedSku);
              const lead = repMap.get(opp.leadOwnerId);
              const quote = calculateQuoteSummary(opp, catalog, policy);
              const isSelected = opp.id === selectedOpportunityId;
              const slaRemaining = Math.max(
                0,
                opp.slaLimitHours - opp.slaElapsedHours,
              );
              const badge = STATUS_BADGE[opp.status];
              const isAcceptable =
                opp.status === 'ASSIGNED' || opp.status === 'DETECTED';

              return (
                <div
                  key={opp.id}
                  onClick={() => onSelectOpportunity(opp.id)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-all ${
                    isSelected
                      ? 'border-[#ccf381] bg-[#1d1d1d] ring-1 ring-[#ccf381]/30'
                      : 'border-[#262626] bg-[#111111] hover:border-[#404040] hover:bg-[#161616]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-white">
                          {acc?.name ?? opp.accountId}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#a1a1aa]">
                        {acc?.segment} · {bp?.id}: {sku?.name}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-black">
                        {opp.score}/100
                      </span>
                    </div>
                  </div>

                  {/* Value & ARR Row */}
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0a0a0a] px-2.5 py-1.5 text-[11px]">
                    <div>
                      <span className="text-[#a1a1aa]">1-Time: </span>
                      <span className="font-mono font-semibold text-white">
                        {formatInrCompact(quote.oneTimeRevenueInr)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#a1a1aa]">ARR: </span>
                      <span className="font-mono font-semibold text-[#ccf381]">
                        {formatInrCompact(quote.recurringArrInr)}
                      </span>
                    </div>
                  </div>

                  {/* Status, SLA, Owner, Quick Accept */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                          opp.slaBreached
                            ? 'text-rose-400'
                            : slaRemaining <= 16
                              ? 'text-[#FF6B35]'
                              : 'text-[#a1a1aa]'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {opp.slaBreached ? 'Breached' : `${slaRemaining}h SLA`}
                      </span>
                    </div>

                    {isAcceptable ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectOpportunity(opp.id);
                          onAcceptOpportunity(opp.id);
                        }}
                        className="rounded-full bg-[#ccf381] px-3 py-1 text-[11px] font-bold text-black transition hover:scale-105"
                      >
                        Accept
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#a1a1aa]">
                        <CheckCircle2 className="h-3 w-3 text-[#ccf381]" />
                        {lead?.name.split(' ')[0]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Deferred Capacity Backlog */}
      <div className="rounded-[24px] border border-[#262626] bg-[#121212] p-4">
        <button
          type="button"
          onClick={() => setShowDeferred((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#ccf381]" />
            <div>
              <div className="text-xs font-bold text-white">
                Deferred Capacity Backlog ({deferredItems.length})
              </div>
              <div className="text-[11px] text-[#a1a1aa]">
                Held safely beyond 5-item cap · Queue aging tracked
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#ccf381]">
            {showDeferred ? 'Hide' : 'Inspect'}
          </span>
        </button>

        {showDeferred && (
          <div className="mt-3 flex flex-col gap-2">
            {deferredItems.length === 0 ? (
              <div className="text-[11px] text-[#a1a1aa]">
                No overflow opportunities deferred for this rep filter.
              </div>
            ) : (
              deferredItems.map((opp) => {
                const acc = accountMap.get(opp.accountId);
                return (
                  <div
                    key={opp.id}
                    onClick={() => onSelectOpportunity(opp.id)}
                    className={`cursor-pointer rounded-xl border p-2.5 text-xs ${
                      opp.id === selectedOpportunityId
                        ? 'border-[#ccf381] bg-[#1d1d1d]'
                        : 'border-[#262626] bg-[#0a0a0a] hover:border-[#404040]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {acc?.name} · {opp.recommendedSku}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#ccf381]">
                        {opp.score}/100
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#a1a1aa]">
                      <span>Aged {opp.queueAgeHours}h in backlog</span>
                      {onPromoteDeferred && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPromoteDeferred(opp.id);
                          }}
                          className="font-semibold text-[#ccf381] hover:underline"
                        >
                          Promote →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Governance Exceptions */}
      <div className="rounded-[24px] border border-[#262626] bg-[#121212] p-4">
        <button
          type="button"
          onClick={() => setShowExceptions((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#FF6B35]" />
            <div>
              <div className="text-xs font-bold text-white">
                Governance Exceptions &amp; Suppressed ({exceptionItems.length})
              </div>
              <div className="text-[11px] text-[#a1a1aa]">
                Guardrail blocks, insufficient cohort &amp; dedup log
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#ccf381]">
            {showExceptions ? 'Hide' : 'Inspect'}
          </span>
        </button>

        {showExceptions && (
          <div className="mt-3 flex flex-col gap-2">
            {exceptionItems.map((opp) => {
              const acc = accountMap.get(opp.accountId);
              const badge = STATUS_BADGE[opp.status];
              const isSelected = opp.id === selectedOpportunityId;
              return (
                <div
                  key={opp.id}
                  onClick={() => {
                    if (opp.status !== 'SUPPRESSED_DUPLICATE') {
                      onSelectOpportunity(opp.id);
                    }
                  }}
                  className={`rounded-xl border p-2.5 text-xs ${
                    opp.status === 'SUPPRESSED_DUPLICATE'
                      ? 'border-[#262626] bg-[#0a0a0a] opacity-80'
                      : isSelected
                        ? 'cursor-pointer border-[#ccf381] bg-[#1d1d1d]'
                        : 'cursor-pointer border-[#262626] bg-[#0a0a0a] hover:border-[#404040]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {acc?.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#a1a1aa]">
                    {opp.suppressedReason ??
                      (opp.status === 'INSUFFICIENT_DATA'
                        ? `Peer cohort size (${opp.peerEvidence.cohortSize}) < min support (${policy.minCohortSupport}) — withheld from scoring queue.`
                        : opp.rejectionDetails[0] ??
                          opp.guardrails.find((g) => !g.passed)?.detail)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Unknown-Data Protection Callout */}
      <div className="rounded-[24px] border border-[#7928ca]/40 bg-gradient-to-br from-[#7928ca]/20 to-[#121212] p-4 text-xs text-white">
        <div className="flex items-center gap-1.5 font-bold text-[#ccf381]">
          <AlertTriangle className="h-3.5 w-3.5 text-[#ccf381]" />
          Unknown-Data Protection Active
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-white/75">
          Missing or unverified ERP fields (e.g.{' '}
          <span className="font-semibold text-white">Deccan Precision</span> legacy firewall serial)
          are marked <code className="rounded bg-[#262626] px-1 text-[#ccf381]">UNKNOWN_DATA</code>{' '}
          until manually verified.
        </p>
      </div>
    </aside>
  );
};
