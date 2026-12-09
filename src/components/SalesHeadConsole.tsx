import React, { useState } from 'react';
import {
  AlertOctagon,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Account,
  AuditEvent,
  Opportunity,
  PolicyConfig,
  ProductSku,
  SalesRep,
  SolutionBlueprint,
} from '../types/domain';
import { calculateQuoteSummary } from '../engine/opportunityEngine';
import {
  formatInr,
  formatInrCompact,
  formatTimestampShort,
} from '../engine/formatters';

interface SalesHeadConsoleProps {
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
  accounts: Account[];
  catalog: ProductSku[];
  blueprints: SolutionBlueprint[];
  reps: SalesRep[];
  policy: PolicyConfig;
  auditEvents: AuditEvent[];
  onUpdatePolicy: (patch: Partial<PolicyConfig>) => void;
  onSimulateSlaBreach: (opportunityId: string) => void;
  onSelectOpportunityAndSwitchToRep: (opportunityId: string) => void;
}

export const SalesHeadConsole: React.FC<SalesHeadConsoleProps> = ({
  opportunities,
  suppressedDuplicates,
  accounts,
  catalog,
  blueprints,
  reps,
  policy,
  auditEvents,
  onUpdatePolicy,
  onSimulateSlaBreach,
  onSelectOpportunityAndSwitchToRep,
}) => {
  const [eventFilter, setEventFilter] = useState<string>('ALL');

  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const blueprintMap = new Map(blueprints.map((b) => [b.id, b]));
  const repMap = new Map(reps.map((r) => [r.id, r]));

  // Segment rollup
  const segmentMap = new Map<
    string,
    { count: number; oneTime: number; arr: number; quoted: number }
  >();
  for (const opp of opportunities) {
    if (
      opp.status === 'BLOCKED_GUARDRAIL' ||
      opp.status === 'INSUFFICIENT_DATA'
    ) {
      continue;
    }
    const acc = accountMap.get(opp.accountId);
    const seg = acc?.segment ?? 'Unknown';
    const quote = calculateQuoteSummary(opp, catalog, policy);
    const curr = segmentMap.get(seg) ?? {
      count: 0,
      oneTime: 0,
      arr: 0,
      quoted: 0,
    };
    curr.count += 1;
    curr.oneTime += quote.oneTimeRevenueInr;
    curr.arr += quote.recurringArrInr;
    if (opp.status === 'QUOTED') curr.quoted += 1;
    segmentMap.set(seg, curr);
  }

  // Rep workload rollup
  const leadReps = reps.filter((r) => !r.isSpecialist);
  const repWorkload = leadReps.map((rep) => {
    const owned = opportunities.filter(
      (o) =>
        o.leadOwnerId === rep.id &&
        o.status !== 'BLOCKED_GUARDRAIL' &&
        o.status !== 'INSUFFICIENT_DATA',
    );
    const totalCredit = owned.reduce(
      (s, o) => s + calculateQuoteSummary(o, catalog, policy).leadOwnerCreditInr,
      0,
    );
    const breached = owned.filter((o) => o.slaBreached).length;
    const quoted = owned.filter((o) => o.status === 'QUOTED').length;
    return {
      rep,
      activeCount: owned.length,
      queuedCapped: Math.min(owned.length, policy.maxQueueItemsPerRep),
      quoted,
      breached,
      totalCredit,
    };
  });

  const filteredEvents = auditEvents.filter((ev) =>
    eventFilter === 'ALL' ? true : ev.eventType === eventFilter,
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Top Row: Segment Pipeline Rollup + Configurable Governance Policies */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Pipeline &amp; Recurring ARR Rollup by Customer Segment
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {suppressedDuplicates.length} Duplicates Suppressed
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Segment</th>
                  <th className="px-3 py-2 text-right">Eligible Opps</th>
                  <th className="px-3 py-2 text-right">One-Time Pipeline</th>
                  <th className="px-3 py-2 text-right">Recurring ARR/AMC</th>
                  <th className="py-2 pl-3 text-right">Quoted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Array.from(segmentMap.entries()).map(([seg, stats]) => (
                  <tr key={seg}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {seg}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      {stats.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                      {formatInrCompact(stats.oneTime)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">
                      {formatInrCompact(stats.arr)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono">
                      {stats.quoted}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Configurable Governance Controls */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Configurable Governance Policies (Live Demo Controls)
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Adjust margin guardrail floor or credit split; guardrails update deterministically across all opportunities.
          </p>

          <div className="mt-3.5 flex flex-col gap-3.5">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="margin-floor-range" className="font-semibold text-slate-800">
                  Gross-Margin Floor Guardrail
                </label>
                <span className="font-mono font-bold text-indigo-700">
                  {policy.marginFloorPct}%
                </span>
              </div>
              <input
                id="margin-floor-range"
                type="range"
                min={8}
                max={26}
                step={1}
                value={policy.marginFloorPct}
                onChange={(e) =>
                  onUpdatePolicy({ marginFloorPct: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>8% (Permissive)</span>
                <span>14% (Default)</span>
                <span>26% (Strict Services)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="split-range" className="font-semibold text-slate-800">
                  Lead / Specialist Attribution Split
                </label>
                <span className="font-mono font-bold text-slate-900">
                  {policy.leadSplitPct}% / {policy.collaboratorSplitPct}%
                </span>
              </div>
              <input
                id="split-range"
                type="range"
                min={50}
                max={90}
                step={5}
                value={policy.leadSplitPct}
                onChange={(e) => {
                  const lead = Number(e.target.value);
                  onUpdatePolicy({
                    leadSplitPct: lead,
                    collaboratorSplitPct: 100 - lead,
                  });
                }}
                className="mt-1.5 w-full accent-slate-800"
              />
              <p className="mt-1 text-[10px] text-slate-500">
                Proposed default 70/30 assumption; requires company approval before production.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sla-limit-range" className="font-semibold text-slate-800">
                  SLA Escalation Policy Window
                </label>
                <span className="font-mono font-bold text-slate-900">
                  {policy.slaHoursLimit} hours
                </span>
              </div>
              <input
                id="sla-limit-range"
                type="range"
                min={24}
                max={72}
                step={12}
                value={policy.slaHoursLimit}
                onChange={(e) =>
                  onUpdatePolicy({ slaHoursLimit: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-amber-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Rep Workload + SLA Exceptions & Deterministic 48h Breach Simulator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Rep Workload */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Rep Workload &amp; Attribution Governance
            </h2>
          </div>
          <div className="mt-3 flex flex-col gap-2.5">
            {repWorkload.map((item) => (
              <div
                key={item.rep.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">
                      {item.rep.name}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-500">
                      {item.rep.division} · {item.rep.region}
                    </span>
                  </div>
                  <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-800">
                    Queue {item.queuedCapped}/{policy.maxQueueItemsPerRep}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span>Total Owned: {item.activeCount}</span>
                  <span>Quoted: {item.quoted}</span>
                  <span
                    className={
                      item.breached > 0
                        ? 'font-semibold text-rose-600'
                        : 'text-emerald-700'
                    }
                  >
                    SLA Breaches: {item.breached}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    Lead Credit: {formatInr(item.totalCredit)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SLA Exceptions & Deterministic Breach Simulator */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">
                48-Hour SLA Monitor &amp; Deterministic Escalation Simulator
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Click &ldquo;Simulate 48h Breach&rdquo; to escalate &amp; reassign deterministically
            </span>
          </div>

          <div className="mt-3 max-h-[340px] overflow-x-auto overflow-y-auto pr-1">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-[11px] font-semibold text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-2">Account / Blueprint</th>
                  <th className="px-2 py-2">Lead Owner</th>
                  <th className="px-2 py-2">SLA Timer</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="py-2 pl-2 text-right">Governance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {opportunities
                  .filter(
                    (o) =>
                      o.status !== 'BLOCKED_GUARDRAIL' &&
                      o.status !== 'INSUFFICIENT_DATA' &&
                      o.status !== 'DEFERRED_CAPACITY',
                  )
                  .map((opp) => {
                    const acc = accountMap.get(opp.accountId);
                    const bp = blueprintMap.get(opp.blueprintId);
                    const owner = repMap.get(opp.leadOwnerId);
                    const backup = repMap.get(opp.backupOwnerId);
                    const pct = Math.min(
                      100,
                      Math.round((opp.slaElapsedHours / opp.slaLimitHours) * 100),
                    );
                    return (
                      <tr key={opp.id}>
                        <td className="py-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() => onSelectOpportunityAndSwitchToRep(opp.id)}
                            className="text-left font-semibold text-indigo-700 hover:underline"
                          >
                            {acc?.name}
                          </button>
                          <div className="text-[10px] text-slate-500">
                            {opp.id} · {bp?.id}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="font-medium text-slate-800">
                            {owner?.name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Backup: {backup?.name}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="font-mono text-[11px] font-semibold text-slate-800">
                            {opp.slaElapsedHours}h / {opp.slaLimitHours}h
                          </div>
                          <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                opp.slaBreached
                                  ? 'bg-rose-600'
                                  : pct >= 70
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              opp.status === 'REASSIGNED'
                                ? 'bg-amber-100 text-amber-900'
                                : opp.status === 'QUOTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : opp.status === 'ACCEPTED'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {opp.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {opp.status === 'REASSIGNED' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              Reassigned
                            </span>
                          ) : opp.status === 'QUOTED' ||
                            opp.status === 'NEGOTIATION' ||
                            opp.status === 'WON' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {opp.status}
                            </span>
                          ) : opp.status === 'LOST' ||
                            opp.status === 'DISMISSED' ||
                            opp.status === 'EXPIRED' ? (
                            <span className="text-[11px] text-slate-500">
                              Closed ({opp.status})
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSimulateSlaBreach(opp.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 transition hover:bg-rose-100"
                            >
                              <AlertOctagon className="h-3 w-3" />
                              Simulate {policy.slaHoursLimit}h Breach
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Session Governance Event Log ({filteredEvents.length} Events)
              </h2>
              <p className="text-[10px] text-slate-500">
                Client-side demo ledger (localStorage); production requires server-enforced append-only audit storage.
              </p>
            </div>
          </div>
          <select
            aria-label="Filter audit log by event type"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Event Types</option>
            <option value="OPPORTUNITY_CREATED">Created</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="QUOTE_GENERATED">Quote Generated</option>
            <option value="SLA_BREACH_SIMULATED">SLA Breach</option>
            <option value="REASSIGNED">Reassigned</option>
            <option value="DUPLICATE_SUPPRESSED">Duplicate Suppressed</option>
            <option value="GUARDRAIL_BLOCKED">Guardrail Blocked</option>
            <option value="POLICY_UPDATED">Policy Updated</option>
          </select>
        </div>

        <div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-100">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Event</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Opportunity</th>
                <th className="px-3 py-2">Audit Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500">
                    {formatTimestampShort(ev.timestamp)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-800">
                      {ev.eventType}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                    {ev.actor}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-indigo-700">
                    {ev.opportunityId}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{ev.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
