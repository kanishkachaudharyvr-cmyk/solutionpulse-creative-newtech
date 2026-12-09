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
      {/* Top Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#ccf381]" />
              <h2 className="font-display text-sm font-bold text-white">
                Pipeline &amp; Recurring ARR Rollup by Customer Segment
              </h2>
            </div>
            <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-0.5 text-[11px] font-semibold text-[#ccf381]">
              {suppressedDuplicates.length} Duplicates Suppressed
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#262626] text-[11px] font-semibold text-[#a1a1aa]">
                <tr>
                  <th className="py-2 pr-3">Segment</th>
                  <th className="px-3 py-2 text-right">Eligible Opps</th>
                  <th className="px-3 py-2 text-right">One-Time Pipeline</th>
                  <th className="px-3 py-2 text-right">Recurring ARR/AMC</th>
                  <th className="py-2 pl-3 text-right">Quoted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {Array.from(segmentMap.entries()).map(([seg, stats]) => (
                  <tr key={seg}>
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      {seg}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-white/80">
                      {stats.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-white">
                      {formatInrCompact(stats.oneTime)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#ccf381]">
                      {formatInrCompact(stats.arr)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-white/80">
                      {stats.quoted}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Configurable Governance Controls */}
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#FF6B35]" />
            <h2 className="font-display text-sm font-bold text-white">
              Configurable Governance Policies (Live Controls)
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-[#a1a1aa]">
            Adjust margin floor or credit split; guardrails update deterministically across all opportunities.
          </p>

          <div className="mt-4 flex flex-col gap-3.5">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="margin-floor-range" className="font-semibold text-white">
                  Gross-Margin Floor Guardrail
                </label>
                <span className="font-mono font-bold text-[#ccf381]">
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
                className="mt-1.5 w-full accent-[#ccf381]"
              />
              <div className="flex justify-between text-[10px] text-[#a1a1aa]">
                <span>8% (Permissive)</span>
                <span>14% (Default)</span>
                <span>26% (Strict Services)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="split-range" className="font-semibold text-white">
                  Lead / Specialist Attribution Split
                </label>
                <span className="font-mono font-bold text-white">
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
                className="mt-1.5 w-full accent-[#7928ca]"
              />
              <p className="mt-1 text-[10px] text-[#a1a1aa]">
                Proposed default 70/30 assumption; requires company approval before production.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sla-limit-range" className="font-semibold text-white">
                  SLA Escalation Policy Window
                </label>
                <span className="font-mono font-bold text-[#FF6B35]">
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
                className="mt-1.5 w-full accent-[#FF6B35]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Rep Workload */}
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#ccf381]" />
            <h2 className="font-display text-sm font-bold text-white">
              Rep Workload &amp; Attribution Governance
            </h2>
          </div>
          <div className="mt-3.5 flex flex-col gap-2.5">
            {repWorkload.map((item) => (
              <div
                key={item.rep.id}
                className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white">{item.rep.name}</span>
                    <span className="ml-2 text-[11px] text-[#a1a1aa]">
                      {item.rep.division} · {item.rep.region}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#ccf381]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#ccf381]">
                    Queue {item.queuedCapped}/{policy.maxQueueItemsPerRep}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#a1a1aa]">
                  <span>Owned: {item.activeCount}</span>
                  <span>Quoted: {item.quoted}</span>
                  <span
                    className={
                      item.breached > 0
                        ? 'font-semibold text-rose-400'
                        : 'text-[#ccf381]'
                    }
                  >
                    SLA Breaches: {item.breached}
                  </span>
                  <span className="font-mono font-semibold text-white">
                    Lead Credit: {formatInr(item.totalCredit)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SLA Exceptions */}
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#FF6B35]" />
              <h2 className="font-display text-sm font-bold text-white">
                48-Hour SLA Monitor &amp; Deterministic Escalation Simulator
              </h2>
            </div>
            <span className="text-[11px] text-[#a1a1aa]">
              Click &ldquo;Simulate 48h Breach&rdquo; to escalate &amp; reassign
            </span>
          </div>

          <div className="mt-3.5 max-h-[340px] overflow-x-auto overflow-y-auto pr-1">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#121212] text-[11px] font-semibold text-[#a1a1aa]">
                <tr className="border-b border-[#262626]">
                  <th className="py-2 pr-2">Account / Blueprint</th>
                  <th className="px-2 py-2">Lead Owner</th>
                  <th className="px-2 py-2">SLA Timer</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="py-2 pl-2 text-right">Governance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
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
                            className="text-left font-semibold text-[#ccf381] hover:underline"
                          >
                            {acc?.name}
                          </button>
                          <div className="text-[10px] text-[#a1a1aa]">
                            {opp.id} · {bp?.id}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="font-medium text-white">
                            {owner?.name}
                          </div>
                          <div className="text-[10px] text-[#a1a1aa]">
                            Backup: {backup?.name}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="font-mono text-[11px] font-semibold text-white">
                            {opp.slaElapsedHours}h / {opp.slaLimitHours}h
                          </div>
                          <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-[#262626]">
                            <div
                              className={`h-full rounded-full ${
                                opp.slaBreached
                                  ? 'bg-rose-500'
                                  : pct >= 70
                                    ? 'bg-[#FF6B35]'
                                    : 'bg-[#ccf381]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              opp.status === 'REASSIGNED'
                                ? 'bg-[#FF6B35]/20 text-orange-300'
                                : opp.status === 'QUOTED'
                                  ? 'bg-[#ccf381]/20 text-[#ccf381]'
                                  : opp.status === 'ACCEPTED'
                                    ? 'bg-[#7928ca]/30 text-purple-200'
                                    : 'bg-sky-500/20 text-sky-300'
                            }`}
                          >
                            {opp.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {opp.status === 'REASSIGNED' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-300">
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              Reassigned
                            </span>
                          ) : opp.status === 'QUOTED' ||
                            opp.status === 'NEGOTIATION' ||
                            opp.status === 'WON' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#ccf381]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {opp.status}
                            </span>
                          ) : opp.status === 'LOST' ||
                            opp.status === 'DISMISSED' ||
                            opp.status === 'EXPIRED' ? (
                            <span className="text-[11px] text-[#a1a1aa]">
                              Closed ({opp.status})
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSimulateSlaBreach(opp.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500 hover:text-white"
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

      {/* Session Governance Event Log */}
      <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#ccf381]" />
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Session Governance Event Log ({filteredEvents.length} Events)
              </h2>
              <p className="text-[10px] text-[#a1a1aa]">
                Client-side demo ledger (localStorage); production requires server-enforced append-only audit storage.
              </p>
            </div>
          </div>
          <select
            aria-label="Filter audit log by event type"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-1.5 text-xs font-medium text-white"
          >
            <option value="ALL" className="bg-[#121212]">All Event Types</option>
            <option value="OPPORTUNITY_CREATED" className="bg-[#121212]">Created</option>
            <option value="ACCEPTED" className="bg-[#121212]">Accepted</option>
            <option value="QUOTE_GENERATED" className="bg-[#121212]">Quote Generated</option>
            <option value="SLA_BREACH_SIMULATED" className="bg-[#121212]">SLA Breach</option>
            <option value="REASSIGNED" className="bg-[#121212]">Reassigned</option>
            <option value="DUPLICATE_SUPPRESSED" className="bg-[#121212]">Duplicate Suppressed</option>
            <option value="GUARDRAIL_BLOCKED" className="bg-[#121212]">Guardrail Blocked</option>
            <option value="POLICY_UPDATED" className="bg-[#121212]">Policy Updated</option>
          </select>
        </div>

        <div className="mt-3.5 max-h-72 overflow-y-auto rounded-2xl border border-[#262626] bg-[#0a0a0a]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#1a1a1a] text-[11px] font-semibold text-[#a1a1aa]">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Event</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Opportunity</th>
                <th className="px-3 py-2">Audit Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626]">
              {filteredEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#161616]">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-[#a1a1aa]">
                    {formatTimestampShort(ev.timestamp)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="rounded-full bg-[#262626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {ev.eventType}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-white/80">
                    {ev.actor}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-[#ccf381]">
                    {ev.opportunityId}
                  </td>
                  <td className="px-3 py-2 text-white/85">{ev.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
