import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  PlayCircle,
  Sparkles,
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

  const topActionable =
    actionable.find((o) => o.accountId === 'ACC-001') ?? actionable[0];
  const topAccount = accounts.find((a) => a.id === topActionable?.accountId);

  const repColors = ['#61DAFB', '#06B6D4', '#ccf381', '#FF6B35'];

  // Build 35 deterministic Bento heatmap squares representing governance & account cells
  const heatmapCells = Array.from({ length: 35 }, (_, idx) => {
    const opp = opportunities[idx % Math.max(1, opportunities.length)];
    if (!opp) return 1;
    if (opp.status === 'BLOCKED_GUARDRAIL') return 4;
    if (opp.status === 'QUOTED' || opp.status === 'WON') return 3;
    if (opp.score >= 75) return 5;
    return 2;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Main 7-Card Bento Grid modelled directly on project(2).zip Modern Dark Bento layout */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* BENTO CARD 1 (Col-span-2 Hero Dark Fluid Card with bottom frosted glass footer) */}
        <div className="relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-[32px] border border-[#262626] bg-black p-6 transition-all hover:-translate-y-0.5 hover:border-[#404040] sm:p-8 md:col-span-2">
          <div
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              background:
                'radial-gradient(circle at 80% 20%, rgba(121, 40, 202, 0.45), transparent 52%), radial-gradient(circle at 20% 80%, rgba(204, 243, 129, 0.25), transparent 50%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="rounded-full border border-[#ccf381]/30 bg-[#ccf381]/10 px-3 py-1 text-xs font-semibold text-[#ccf381]">
              Executive Command Center · {accounts.length} Synthetic Accounts
            </span>
            <button
              type="button"
              onClick={() => onGoToSalesperson()}
              className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white hover:text-black"
            >
              Cockpit
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative z-10 mt-6">
            <div className="mb-1 text-base font-medium text-[#ccf381] sm:text-lg">
              Modeled Active Opportunity Pool
            </div>
            <div className="font-display text-5xl leading-[0.9] font-bold tracking-tighter text-white sm:text-6xl lg:text-[72px]">
              {formatInrCompact(forecastOneTime + forecastArr)}
            </div>
            <div className="mt-5 rounded-2xl border-t border-white/20 bg-white/10 p-4 backdrop-blur-md sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-white/90 sm:text-sm">
                  {actionable.length} eligible opportunities · Quoted pipeline{' '}
                  <strong className="font-mono text-[#ccf381]">
                    {formatInrCompact(quotedTotal)}
                  </strong>{' '}
                  · Strictly separated from realized ERP revenue.
                </p>
                <button
                  type="button"
                  onClick={onStartJuryDemo}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#ccf381] px-4 py-2 text-xs font-bold text-black transition hover:scale-105"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Guided Jury Demo
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* BENTO CARD 2 (Gradient Metric Card — Magenta-Purple ARR + Lime Growth Badge) */}
        <div className="flex min-h-[360px] flex-col justify-between rounded-[32px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-6 transition-all hover:-translate-y-0.5 hover:border-[#404040] sm:p-8">
          <div>
            <div className="mb-2 text-xs font-semibold tracking-wider text-[#a1a1aa] uppercase sm:text-sm">
              Forecast Recurring ARR
            </div>
            <div className="font-display bg-gradient-to-br from-[#7928ca] to-[#ff0080] bg-clip-text text-4xl leading-none font-bold text-transparent sm:text-5xl">
              {formatInrCompact(forecastArr)}
            </div>
            <p className="mt-2 text-xs text-[#a1a1aa]">
              Annualized AMC &amp; managed annuity potential across blueprints
            </p>
          </div>

          <div className="mt-8">
            <div className="mb-1.5 text-xs font-semibold tracking-wider text-[#a1a1aa] uppercase">
              Invoice-Realized Revenue
            </div>
            <div className="font-display mb-3 text-3xl leading-none font-bold text-white sm:text-4xl">
              {formatInrCompact(realizedTotal)}
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ccf381]/10 px-3 py-1 text-xs font-semibold text-[#ccf381]">
              {wonPendingInvoice > 0
                ? `${wonPendingInvoice} WON awaiting invoice`
                : '0 unbilled WON · invoice-gated'}
            </div>
          </div>
        </div>

        {/* BENTO CARD 3 (Signature Inverted Pure White Contrast Card — Priority Account Focus) */}
        <div className="flex min-h-[340px] flex-col justify-between rounded-[32px] border border-[#262626] bg-white p-6 text-black transition-all hover:-translate-y-0.5 sm:min-h-[360px] sm:p-8">
          <div className="flex items-start justify-between">
            <span className="rounded-full bg-black px-4 py-2 text-xs font-bold text-white">
              Top Opportunity
            </span>
            <button
              type="button"
              onClick={() => onGoToSalesperson(topActionable?.id)}
              className="text-xs font-bold text-black/70 underline hover:text-black"
            >
              Inspect →
            </button>
          </div>

          <div className="my-4 flex flex-1 flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-black text-white sm:h-20 sm:w-20">
              <Layers className="h-8 w-8 text-[#ccf381]" />
            </div>
            <div className="mb-1 text-xs font-bold tracking-wider uppercase opacity-60">
              Score {topActionable?.score ?? 0}/100 · {topAccount?.segment}
            </div>
            <div className="font-display text-2xl leading-tight font-bold tracking-tight text-black sm:text-3xl">
              {topAccount?.name ?? 'Apex Infra Systems'}
            </div>
          </div>

          <div className="border-t border-black/10 pt-4 text-xs leading-relaxed font-medium text-black/80">
            Slot <strong className="font-mono">{topActionable?.recommendedSku}</strong> · Avg
            blueprint fill <strong>{formatPct(avgCompletenessPct, 0)}</strong> across installed
            base.
          </div>
        </div>

        {/* BENTO CARD 4 (Col-span-2 Progress Bars Card mirroring Top Tech Stack) */}
        <div className="rounded-[32px] border border-[#262626] bg-gradient-to-br from-[#1a1a1a] to-[#121212] p-6 transition-all hover:-translate-y-0.5 hover:border-[#404040] sm:p-8 md:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
                Rep Capacity &amp; Blueprint Load
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                5-item attention budget · Overflow safely held in Deferred Backlog
              </p>
            </div>
            <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-1 font-mono text-xs text-[#ccf381]">
              Cap {policy.maxQueueItemsPerRep}/Rep · {deferredCount} Deferred
            </span>
          </div>

          <div className="space-y-4">
            {leadReps.map((rep, idx) => {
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
              const fillPct = Math.min(
                100,
                Math.round((active / Math.max(1, policy.maxQueueItemsPerRep)) * 100),
              );
              const color = repColors[idx % repColors.length];
              return (
                <div key={rep.id} className="flex items-center gap-4">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold"
                    style={{ backgroundColor: `${color}22`, color }}
                  >
                    {rep.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')}
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        {rep.name}{' '}
                        <span className="text-[11px] font-normal text-[#a1a1aa]">
                          ({rep.region})
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-white">
                        Active {active}/{policy.maxQueueItemsPerRep} · Deferred {deferred}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#262626]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${fillPct}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* BENTO CARD 5 (Signature Vibrant Orange Gradient Card — Governance Policies & Split) */}
        <div className="relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[32px] border border-[#262626] bg-gradient-to-br from-[#FF6B35] to-[#F7931E] p-6 text-black transition-all hover:-translate-y-0.5 sm:min-h-[360px] sm:p-8">
          <div className="relative z-10">
            <div className="mb-1 text-xs font-bold tracking-wider text-black/80 uppercase">
              Proposed Policy Guardrail
            </div>
            <div className="font-display text-3xl leading-tight font-bold text-black sm:text-4xl">
              {policy.marginFloorPct}% Floor
            </div>
            <p className="mt-2 text-xs font-semibold text-black/80">
              {policy.leadSplitPct}/{policy.collaboratorSplitPct} Lead/Specialist credit split ·{' '}
              {policy.slaHoursLimit}h SLA escalation window
            </p>
          </div>

          <div className="relative z-10">
            <div className="mb-3 text-xs font-bold text-black uppercase">
              Active Governance Spectrum
            </div>
            <div className="mb-4 flex items-center gap-2">
              <div className="h-10 w-10 rounded-full border-2 border-black bg-black" title="Margin Floor" />
              <div className="h-10 w-10 rounded-full border-2 border-black bg-[#7928ca]" title="Bayesian Smoothing" />
              <div className="h-10 w-10 rounded-full border-2 border-black bg-[#ccf381]" title="Approved Queue" />
            </div>
            <button
              type="button"
              onClick={onGoToSalesHead}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-black px-4 py-2.5 text-xs font-bold text-white transition hover:bg-black/85"
            >
              Configure in Sales Head Console
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* BENTO CARD 6 (Signature Dark Heatmap Matrix Card — Guardrails & Exceptions) */}
        <div className="flex flex-col justify-between rounded-[32px] border border-[#262626] bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a] p-6 transition-all hover:-translate-y-0.5 hover:border-[#404040] sm:p-8">
          <div>
            <div className="mb-2 text-xs font-semibold tracking-wider text-[#a1a1aa] uppercase">
              Guardrail &amp; Dedup Pulse
            </div>
            <div className="font-display mb-1 text-2xl font-bold text-white">
              {blockedCount + insufficientCount} Held · {suppressedDuplicates.length} Deduped
            </div>
            <div className="mb-5 text-xs text-[#a1a1aa]">
              Canonical key prevents cross-BP double counting.
            </div>
          </div>

          <div>
            <div className="mb-4 grid grid-cols-7 gap-1.5" aria-hidden="true">
              {heatmapCells.map((lvl, i) => (
                <div
                  key={i}
                  className={`aspect-square rounded ${
                    lvl === 1
                      ? 'bg-[#262626]'
                      : lvl === 2
                        ? 'bg-[#7928ca]/40'
                        : lvl === 3
                          ? 'bg-[#7928ca]'
                          : lvl === 4
                            ? 'bg-[#FF6B35]'
                            : 'bg-[#ccf381]'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={onGoToRejectionLab}
              className="text-xs font-bold text-[#ccf381] hover:underline"
            >
              Inspect 9 Rejection Scenarios →
            </button>
          </div>
        </div>

        {/* BENTO CARD 7 (Col-span-4 Full-Width Bottom Action Strip) */}
        <div className="flex min-h-[180px] flex-col items-start justify-between gap-6 rounded-[32px] border border-[#262626] bg-gradient-to-r from-[#121212] to-[#1a1a1a] p-6 transition-all hover:-translate-y-0.5 hover:border-[#404040] sm:flex-row sm:items-center sm:p-8 lg:col-span-4 lg:px-12">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#ccf381]">
              <Sparkles className="h-3.5 w-3.5" />
              Simulated 6-Month Pilot Gate: {pilotEval.decision}
            </div>
            <h3 className="font-display mb-1.5 text-2xl font-bold text-white sm:text-3xl">
              Prove ROI with Matched-Cohort Governance
            </h3>
            <p className="max-w-2xl text-xs text-[#a1a1aa] sm:text-sm">
              Illustrative pilot benchmark (+16.4% cross-sell lift, +11.2pp attach, 84% adoption,
              96% SLA). All records are synthetic and stored locally in browser storage.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
            <button
              type="button"
              onClick={onGoToPilot}
              className="rounded-full border border-white/20 bg-transparent px-6 py-3.5 text-sm font-bold whitespace-nowrap text-white transition hover:scale-105 hover:border-white"
            >
              Pilot &amp; DPDP Fit
            </button>
            <button
              type="button"
              onClick={onStartJuryDemo}
              className="flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold whitespace-nowrap text-black transition-all hover:scale-105 hover:bg-[#ccf381]"
            >
              Launch Guided Demo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
