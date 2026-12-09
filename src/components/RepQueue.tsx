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
  DETECTED: { label: 'Detected', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  ASSIGNED: { label: 'Assigned', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  ACCEPTED: { label: 'Accepted', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  QUOTED: { label: 'Quoted', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  NEGOTIATION: { label: 'Negotiation', cls: 'bg-teal-100 text-teal-800 border-teal-200' },
  WON: { label: 'Closed WON', cls: 'bg-emerald-200 text-emerald-950 border-emerald-300' },
  LOST: { label: 'Closed LOST', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
  EXPIRED: { label: 'Expired', cls: 'bg-slate-200 text-slate-600 border-slate-300' },
  DISMISSED: { label: 'Dismissed', cls: 'bg-slate-200 text-slate-600 border-slate-300' },
  ESCALATED: { label: 'Escalated', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  REASSIGNED: { label: 'Reassigned (SLA)', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  BLOCKED_GUARDRAIL: { label: 'Blocked (Guardrail)', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  SUPPRESSED_DUPLICATE: { label: 'Suppressed Dup', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
  INSUFFICIENT_DATA: { label: 'Insufficient Data', cls: 'bg-violet-100 text-violet-800 border-violet-200' },
  DEFERRED_CAPACITY: { label: 'Deferred Backlog', cls: 'bg-amber-50 text-amber-900 border-amber-300' },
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
  // Default to logged-in rep Aarav Mehta (REP-01) so Apex Infra Systems is immediately visible in Top 5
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

  // Active attention-budget queue excludes blocked, insufficient, suppressed, and deferred items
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
    <aside className="flex flex-col gap-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Prioritised Rep Queue
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Capped at {policy.maxQueueItemsPerRep} active items · Overflow held in Deferred Backlog
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
            {topFiveQueue.length} / {policy.maxQueueItemsPerRep}
          </span>
        </div>

        {/* Rep Filter */}
        <div className="mt-2.5 flex items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Filter queue by lead salesperson"
            value={selectedRepFilter}
            onChange={(e) => setSelectedRepFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            {reps
              .filter((r) => !r.isSpecialist)
              .map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.name} ({rep.region})
                </option>
              ))}
            <option value="ALL">All Lead Reps (Top {policy.maxQueueItemsPerRep})</option>
          </select>
        </div>

        {/* Max 5 Queue List */}
        <div className="mt-3 flex flex-col gap-2.5">
          {topFiveQueue.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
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
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-900">
                          {acc?.name ?? opp.accountId}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500">
                        {acc?.segment} · {bp?.id}: {sku?.name}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                        {opp.score}/100
                      </span>
                    </div>
                  </div>

                  {/* Value & ARR Row */}
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 px-2 py-1.5 text-[11px]">
                    <div>
                      <span className="text-slate-500">One-Time: </span>
                      <span className="font-semibold text-slate-800">
                        {formatInrCompact(quote.oneTimeRevenueInr)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">ARR/AMC: </span>
                      <span className="font-semibold text-emerald-700">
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
                            ? 'text-rose-600'
                            : slaRemaining <= 16
                              ? 'text-amber-700'
                              : 'text-slate-500'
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
                        className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Accept
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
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

      {/* Deferred Capacity Backlog (Prevents silent loss of overflow items!) */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setShowDeferred((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                Deferred Capacity Backlog ({deferredItems.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Held safely beyond 5-item cap · Queue aging tracked
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-indigo-600">
            {showDeferred ? 'Hide' : 'Inspect'}
          </span>
        </button>

        {showDeferred && (
          <div className="mt-3 flex flex-col gap-2">
            {deferredItems.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                No overflow opportunities deferred for this rep filter.
              </div>
            ) : (
              deferredItems.map((opp) => {
                const acc = accountMap.get(opp.accountId);
                return (
                  <div
                    key={opp.id}
                    onClick={() => onSelectOpportunity(opp.id)}
                    className={`cursor-pointer rounded-lg border p-2.5 text-xs ${
                      opp.id === selectedOpportunityId
                        ? 'border-indigo-400 bg-indigo-50/40'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {acc?.name} · {opp.recommendedSku}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {opp.score}/100
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                      <span>Aged {opp.queueAgeHours}h in backlog</span>
                      {onPromoteDeferred && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPromoteDeferred(opp.id);
                          }}
                          className="font-semibold text-indigo-600 hover:underline"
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

      {/* Edge-Case Governance Drawer: Guardrail-Blocked, Insufficient Data & Suppressed Duplicates */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setShowExceptions((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                Governance Exceptions &amp; Suppressed ({exceptionItems.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Guardrail blocks, insufficient cohort &amp; dedup log
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-indigo-600">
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
                  className={`rounded-lg border p-2.5 text-xs ${
                    opp.status === 'SUPPRESSED_DUPLICATE'
                      ? 'border-slate-200 bg-slate-50 opacity-85'
                      : isSelected
                        ? 'cursor-pointer border-indigo-400 bg-indigo-50/40'
                        : 'cursor-pointer border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {acc?.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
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

      {/* Explicit Unknown-Data Account Callout */}
      <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3 text-xs text-violet-950">
        <div className="flex items-center gap-1.5 font-semibold">
          <AlertTriangle className="h-3.5 w-3.5 text-violet-700" />
          Unknown-Data Protection Active
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-violet-800">
          Missing or unverified ERP fields (e.g.{' '}
          <span className="font-semibold">Deccan Precision</span> legacy firewall serial)
          are marked <code className="rounded bg-violet-100 px-1">UNKNOWN_DATA</code>{' '}
          until manually verified.
        </p>
      </div>
    </aside>
  );
};
