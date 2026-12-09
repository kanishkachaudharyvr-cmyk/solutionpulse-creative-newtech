import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Layers,
  PlayCircle,
  ShieldAlert,
  TrendingUp,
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
import { computeInstalledBase, evaluateAccountBlueprints } from '../engine/installedBase';
import { DEFAULT_SIMULATED_PILOT_METRICS, evaluatePilotDecision } from '../engine/pilotGovernance';
import { formatInrCompact, formatPct } from '../engine/formatters';

interface ExecutiveCommandCenterProps {
  accounts: Account[];
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  blueprints: SolutionBlueprint[];
  catalog: ProductSku[];
  reps: SalesRep[];
  policy: PolicyConfig;
  onGoToSalesperson: (oppId?: string) => void;
  onGoToSalesHead: () => void;
  onGoToRejectionLab: () => void;
  onGoToPilot: () => void;
  onStartJuryDemo: () => void;
}

export const ExecutiveCommandCenter: React.FC<ExecutiveCommandCenterProps> = ({
  accounts,
  opportunities,
  suppressedDuplicates,
  orderLines,
  contracts,
  blueprints,
  catalog,
  reps,
  policy,
  onGoToSalesperson,
  onGoToSalesHead,
  onGoToRejectionLab,
  onGoToPilot,
  onStartJuryDemo,
}) => {
  const actionable = opportunities.filter(
    (o) =>
      o.status !== 'BLOCKED_GUARDRAIL' &&
      o.status !== 'INSUFFICIENT_DATA' &&
      o.status !== 'SUPPRESSED_DUPLICATE',
  );

  const forecastOneTime = actionable.reduce((s, o) => s + o.forecastOneTimeInr, 0);
  const forecastArr = actionable.reduce((s, o) => s + o.forecastArrInr, 0);
  const quotedTotal = opportunities
    .filter((o) => o.quotedOneTimeInr !== undefined || o.quotedArrInr !== undefined)
    .reduce((s, o) => s + (o.quotedOneTimeInr ?? 0) + (o.quotedArrInr ?? 0), 0);

  const realizedOneTime = opportunities.reduce((s, o) => s + o.realizedOneTimeInr, 0);
  const realizedArr = opportunities.reduce((s, o) => s + o.realizedArrInr, 0);
  const realizedTotal = realizedOneTime + realizedArr;

  const wonPendingInvoice = opportunities.filter(
    (o) => o.status === 'WON' && !o.invoiceRef,
  ).length;

  // Average blueprint completeness across accounts where footprint exists
  let bpTotalPct = 0;
  let bpSampleCount = 0;
  for (const acc of accounts) {
    const installed = computeInstalledBase(acc, orderLines, contracts, catalog);
    const evals = evaluateAccountBlueprints(acc, blueprints, installed);
    for (const ev of evals) {
      if (ev.installedCount > 0) {
        bpTotalPct += ev.completenessPct;
        bpSampleCount += 1;
      }
    }
  }
  const avgCompletenessPct =
    bpSampleCount > 0 ? Math.round(bpTotalPct / bpSampleCount) : 0;

  const blockedCount = opportunities.filter(
    (o) => o.status === 'BLOCKED_GUARDRAIL',
  ).length;
  const insufficientCount = opportunities.filter(
    (o) => o.status === 'INSUFFICIENT_DATA',
  ).length;
  const deferredCount = opportunities.filter(
    (o) => o.status === 'DEFERRED_CAPACITY',
  ).length;

  const leadReps = reps.filter((r) => !r.isSpecialist);
  const pilotEval = evaluatePilotDecision(DEFAULT_SIMULATED_PILOT_METRICS);

  return (
    <div className="flex flex-col gap-5">
      {/* Executive Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-900 p-5 text-white shadow-sm">
        <div>
          <div className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            Executive Command Center · SolutionPulse Governance Overview
          </div>
          <h2 className="mt-1 text-xl font-bold">
            Pipeline Forecast vs. Quoted vs. Invoice-Realized Revenue
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Strictly separates modeled pipeline, draft quotes, and invoice-settled realized revenue
            across {accounts.length} synthetic accounts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onStartJuryDemo}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            <PlayCircle className="h-4 w-4" />
            Guided Jury Demo
          </button>
          <button
            type="button"
            onClick={() => onGoToSalesperson()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            Open Salesperson Cockpit
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Top Financial & Operational Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Forecast One-Time Pipeline
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
            {formatInrCompact(forecastOneTime)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {actionable.length} eligible opportunities
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-700">
            Forecast Recurring ARR / AMC
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-900">
            {formatInrCompact(forecastArr)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700">
            Annualized annuity &amp; managed care stream
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold text-indigo-700">
            Quoted Pipeline Value
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-indigo-950">
            {formatInrCompact(quotedTotal)}
          </div>
          <div className="mt-1 text-[11px] text-indigo-700">
            Draft BOM quotes approved by reps
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">
            Invoice-Realized Revenue
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
            {formatInrCompact(realizedTotal)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {wonPendingInvoice > 0
              ? `${wonPendingInvoice} WON deal awaiting invoice settlement`
              : '0 unbilled WON deals · strictly invoice-backed'}
          </div>
        </div>
      </div>

      {/* Middle Row: Solution Completeness, Rep Productivity, Governance Exceptions, Pilot Status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
              <Layers className="h-4 w-4 text-indigo-600" />
              Solution Completeness &amp; Productivity
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">Avg Active Blueprint</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatPct(avgCompletenessPct, 0)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">Queue Cap Compliance</div>
              <div className="mt-1 font-mono text-xl font-bold text-indigo-700">
                Max {policy.maxQueueItemsPerRep}/Rep
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1.5 text-xs">
            {leadReps.map((rep) => {
              const active = opportunities.filter(
                (o) =>
                  o.leadOwnerId === rep.id &&
                  (o.status === 'ASSIGNED' ||
                    o.status === 'ACCEPTED' ||
                    o.status === 'QUOTED' ||
                    o.status === 'NEGOTIATION' ||
                    o.status === 'REASSIGNED'),
              ).length;
              const deferred = opportunities.filter(
                (o) => o.leadOwnerId === rep.id && o.status === 'DEFERRED_CAPACITY',
              ).length;
              return (
                <div
                  key={rep.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                >
                  <span className="font-semibold text-slate-800">{rep.name}</span>
                  <span className="font-mono text-[11px] text-slate-600">
                    Active {active}/{policy.maxQueueItemsPerRep} · Deferred {deferred}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Governance Exceptions */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Governance &amp; Safety Filters
            </h3>
            <button
              type="button"
              onClick={onGoToRejectionLab}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Open Rejection Lab →
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2">
              <span className="font-semibold text-rose-900">
                Guardrail Blocked (Margin / Quality / Objection)
              </span>
              <span className="font-mono font-bold text-rose-700">{blockedCount}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2">
              <span className="font-semibold text-violet-900">
                Insufficient Cohort Abstentions
              </span>
              <span className="font-mono font-bold text-violet-700">
                {insufficientCount}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="font-semibold text-slate-800">
                Canonical Duplicates Suppressed
              </span>
              <span className="font-mono font-bold text-slate-900">
                {suppressedDuplicates.length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
              <span className="font-semibold text-amber-900">
                Deferred in Rep Capacity Backlog
              </span>
              <span className="font-mono font-bold text-amber-800">
                {deferredCount}
              </span>
            </div>
          </div>
        </div>

        {/* Pilot & Quick Actions */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              6-Month Pilot Gate Status (Simulated)
            </h3>
            <button
              type="button"
              onClick={onGoToPilot}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Configure Pilot →
            </button>
          </div>

          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Simulated Gate Output: {pilotEval.decision}
            </div>
            <p className="mt-1 text-[11px] text-emerald-800">
              Illustrative benchmark only (+16.4% cross-sell, +11.2pp attach, 84% adoption,
              96% SLA). Subject to live pilot execution.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onGoToSalesHead}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Users className="h-3.5 w-3.5" />
              Sales Head Console
            </button>
            <button
              type="button"
              onClick={onGoToRejectionLab}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Rejection Lab
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              All records synthetic; browser persistence is single-user demo storage only.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
