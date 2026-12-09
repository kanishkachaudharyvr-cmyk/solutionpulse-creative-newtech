import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  Gauge,
  Layers,
  Network,
  PlayCircle,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Account,
  ContractAnnuity,
  CustomerInteraction,
  HistoricalCohortRecord,
  Opportunity,
  OrderLine,
  PolicyConfig,
  ProductSku,
  SalesRep,
  ScoreWeights,
  SolutionBlueprint,
} from '../types/domain';
import {
  computeTransparentScore,
  evaluateRejectionLabScenarios,
} from '../engine/opportunityEngine';
import {
  COMMERCIAL_SCENARIO_PRESETS,
  CommercialImpactInputs,
  computeCommercialImpact,
} from '../engine/commercialImpact';
import { runScaleBenchmarkSuite, ScaleBenchmarkRow } from '../engine/benchmark';
import { runSyntheticEvaluation } from '../engine/evaluation';
import { validateAndNormalizeDataset } from '../engine/validation';
import { computeInstalledBase } from '../engine/installedBase';
import { optimizeSolutionBundle } from '../engine/solutionGraph';
import { formatInr, formatInrCompact, formatPct } from '../engine/formatters';

interface DataLabViewProps {
  accounts: Account[];
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  catalog: ProductSku[];
  blueprints: SolutionBlueprint[];
  reps: SalesRep[];
  historicalRecords: HistoricalCohortRecord[];
  interactions: CustomerInteraction[];
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
  policy: PolicyConfig;
}

type LabSubTab =
  | 'rejection'
  | 'commercial'
  | 'benchmarks'
  | 'sensitivity'
  | 'evaluation';

// Measured Node v24.13.0 CLI snapshot (npm run benchmark, Intel Pentium 4417U @ 2.30GHz, seed=20261212)
const MEASURED_CLI_BENCHMARKS_18BP: ScaleBenchmarkRow[] = [
  {
    accountCount: 15,
    blueprintCount: 18,
    seed: 20261212,
    dataGenMs: 0.34,
    validationMs: 0.1,
    scoringMs: 21.32,
    totalMs: 21.76,
    throughputAccountsPerSec: 704,
    p50PerAccountMs: 0.3184,
    p95PerAccountMs: 0.9832,
    p99PerAccountMs: 0.9832,
    opportunityCount: 28,
    duplicateSuppressedCount: 105,
    guardrailRejectedCount: 25,
    heapUsedMb: 62.6,
    deterministicVerified: true,
  },
  {
    accountCount: 100,
    blueprintCount: 18,
    seed: 20261212,
    dataGenMs: 8.79,
    validationMs: 1.49,
    scoringMs: 51.0,
    totalMs: 61.28,
    throughputAccountsPerSec: 1961,
    p50PerAccountMs: 0.1027,
    p95PerAccountMs: 1.7385,
    p99PerAccountMs: 6.4642,
    opportunityCount: 212,
    duplicateSuppressedCount: 717,
    guardrailRejectedCount: 148,
    heapUsedMb: 77.68,
    deterministicVerified: true,
  },
  {
    accountCount: 1000,
    blueprintCount: 18,
    seed: 20261212,
    dataGenMs: 17.33,
    validationMs: 11.08,
    scoringMs: 320.0,
    totalMs: 348.41,
    throughputAccountsPerSec: 3125,
    p50PerAccountMs: 0.0851,
    p95PerAccountMs: 0.7736,
    p99PerAccountMs: 4.395,
    opportunityCount: 2177,
    duplicateSuppressedCount: 7151,
    guardrailRejectedCount: 1425,
    heapUsedMb: 47.04,
    deterministicVerified: true,
  },
  {
    accountCount: 5000,
    blueprintCount: 18,
    seed: 20261212,
    dataGenMs: 16.28,
    validationMs: 57.37,
    scoringMs: 1194.03,
    totalMs: 1267.68,
    throughputAccountsPerSec: 4187,
    p50PerAccountMs: 0.085,
    p95PerAccountMs: 0.543,
    p99PerAccountMs: 3.6843,
    opportunityCount: 10743,
    duplicateSuppressedCount: 35585,
    guardrailRejectedCount: 7201,
    heapUsedMb: 86.06,
    deterministicVerified: true,
  },
  {
    accountCount: 12000,
    blueprintCount: 18,
    seed: 20261212,
    dataGenMs: 36.31,
    validationMs: 135.65,
    scoringMs: 2862.98,
    totalMs: 3034.94,
    throughputAccountsPerSec: 4191,
    p50PerAccountMs: 0.0908,
    p95PerAccountMs: 0.5805,
    p99PerAccountMs: 3.8563,
    opportunityCount: 25647,
    duplicateSuppressedCount: 85243,
    guardrailRejectedCount: 17333,
    heapUsedMb: 111.8,
    deterministicVerified: true,
  },
];

export const DataLabView: React.FC<DataLabViewProps> = ({
  accounts,
  orderLines,
  contracts,
  catalog,
  blueprints,
  reps,
  historicalRecords,
  interactions,
  opportunities,
  suppressedDuplicates,
  policy,
}) => {
  const [subTab, setSubTab] = useState<LabSubTab>('rejection');

  const [presetName, setPresetName] = useState<
    'Conservative' | 'Base' | 'Optimistic' | 'Custom'
  >('Base');
  const [impactInputs, setImpactInputs] = useState<CommercialImpactInputs>(
    COMMERCIAL_SCENARIO_PRESETS.Base,
  );

  const [liveBenchmarks, setLiveBenchmarks] = useState<ScaleBenchmarkRow[] | null>(
    null,
  );

  const [testWeights, setTestWeights] = useState<ScoreWeights>(policy.weights);
  const [optAccountId, setOptAccountId] = useState<string>('ACC-001');
  const [optBpId, setOptBpId] = useState<string>('BP-01');
  const [optBudgetInr, setOptBudgetInr] = useState<number>(750000);

  const rejectionScenarios = useMemo(
    () =>
      evaluateRejectionLabScenarios(
        accounts,
        orderLines,
        contracts,
        blueprints,
        catalog,
        reps,
        historicalRecords,
        interactions,
        policy,
      ),
    [
      accounts,
      orderLines,
      contracts,
      blueprints,
      catalog,
      reps,
      historicalRecords,
      interactions,
      policy,
    ],
  );

  const impactResult = useMemo(
    () => computeCommercialImpact(impactInputs, presetName),
    [impactInputs, presetName],
  );

  const validationReport = useMemo(
    () =>
      validateAndNormalizeDataset(
        accounts,
        orderLines,
        catalog,
        policy.maxDataStalenessDays,
      ).report,
    [accounts, orderLines, catalog, policy.maxDataStalenessDays],
  );

  const evaluationSummary = useMemo(() => runSyntheticEvaluation(), []);

  const sensitivityRows = useMemo(() => {
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const bpMap = new Map(blueprints.map((b) => [b.id, b]));
    const skuMap = new Map(catalog.map((p) => [p.sku, p]));

    const eligible = opportunities.filter(
      (o) => o.guardrailPassed && o.status !== 'INSUFFICIENT_DATA',
    );
    const customPolicy: PolicyConfig = { ...policy, weights: testWeights };

    const rescored = eligible
      .map((opp, origIdx) => {
        const acc = accMap.get(opp.accountId)!;
        const bp = bpMap.get(opp.blueprintId)!;
        const sku = skuMap.get(opp.recommendedSku)!;
        const slot = bp.slots.find((s) => s.slotId === opp.primaryGapSlotId)!;
        const { breakdown } = computeTransparentScore(
          slot.role,
          opp.peerEvidence,
          acc.lastOrderDate,
          false,
          sku,
          acc,
          bp,
          interactions,
          customPolicy,
        );
        return {
          opp,
          accountName: acc.name,
          origRank: origIdx + 1,
          origScore: opp.score,
          newScore: breakdown.total,
        };
      })
      .sort((a, b) => b.newScore - a.newScore);

    return rescored.map((item, idx) => ({
      ...item,
      newRank: idx + 1,
      rankDelta: item.origRank - (idx + 1),
    }));
  }, [opportunities, accounts, blueprints, catalog, interactions, policy, testWeights]);

  const optimizerResult = useMemo(() => {
    const acc = accounts.find((a) => a.id === optAccountId) ?? accounts[0];
    const bp = blueprints.find((b) => b.id === optBpId) ?? blueprints[0];
    const installed = computeInstalledBase(acc, orderLines, contracts, catalog);
    return optimizeSolutionBundle(acc, bp, catalog, installed, policy, optBudgetInr);
  }, [accounts, blueprints, orderLines, contracts, catalog, policy, optAccountId, optBpId, optBudgetInr]);

  const handleRunBrowserBenchmark = () => {
    const rows = runScaleBenchmarkSuite([15, 100, 1000, 5000], 18, 20261212, 1);
    setLiveBenchmarks(rows);
  };

  const displayBenchmarks = liveBenchmarks ?? MEASURED_CLI_BENCHMARKS_18BP;

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] border border-[#262626] bg-[#121212] p-4">
        <div>
          <div className="font-display text-sm font-bold text-white">
            Intelligence &amp; Evidence Laboratory
          </div>
          <div className="text-[11px] text-[#a1a1aa]">
            Live engine decision audits, commercial impact, 12k-account scale benchmarks, sensitivity &amp; leakage-safe evaluation
          </div>
        </div>
        <div className="flex flex-wrap gap-1 rounded-full border border-[#262626] bg-[#0a0a0a] p-1">
          {[
            { id: 'rejection', label: 'Rejection Lab (9)', icon: FlaskConical },
            { id: 'commercial', label: 'Commercial Simulator', icon: Calculator },
            { id: 'benchmarks', label: 'Scale Benchmarks', icon: Gauge },
            { id: 'sensitivity', label: 'Weights & Bundle Opt', icon: SlidersHorizontal },
            { id: 'evaluation', label: 'Evaluation & Data QA', icon: Scale },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as LabSubTab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === tab.id
                  ? 'bg-[#ccf381] text-black shadow-sm'
                  : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. RECOMMENDATION REJECTION LAB */}
      {subTab === 'rejection' && (
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
                <FlaskConical className="h-5 w-5 text-[#ccf381]" />
                Recommendation Rejection Lab (9 Reproducible Engine Scenarios)
              </h2>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                Executes the live recommendation engine (not static cards) to demonstrate eligible bundles and why unsafe/low-margin/unsupported pitches are blocked.
              </p>
            </div>
            <span className="rounded-full border border-[#262626] bg-[#0a0a0a] px-3 py-1 font-mono text-[11px] font-semibold text-[#ccf381]">
              Margin Floor: {policy.marginFloorPct}% · Min Cohort: {policy.minCohortSupport}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {rejectionScenarios.map((sc) => {
              const badgeCls =
                sc.finalDecision === 'ELIGIBLE'
                  ? 'bg-[#ccf381] text-black border-[#ccf381]'
                  : sc.finalDecision === 'HELD_UNKNOWN' ||
                      sc.finalDecision === 'INSUFFICIENT_DATA'
                    ? 'bg-[#7928ca]/30 text-purple-200 border-[#7928ca]/50'
                    : sc.finalDecision === 'DEFERRED_CAPACITY'
                      ? 'bg-[#FF6B35]/20 text-orange-300 border-[#FF6B35]/40'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

              return (
                <div
                  key={sc.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#0a0a0a] p-4 text-xs transition hover:border-[#404040]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display font-bold text-white">{sc.title}</span>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badgeCls}`}
                      >
                        {sc.finalDecision}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[#ccf381]">
                      {sc.accountName} · {sc.sku} ({sc.blueprintId})
                    </div>
                    <div className="mt-2.5 rounded-xl border border-[#262626] bg-[#121212] p-2.5 text-[11px] text-[#a1a1aa]">
                      <div>
                        <strong className="text-white">Input:</strong> {sc.inputSummary}
                      </div>
                      <div className="mt-1">
                        <strong className="text-white">Rule:</strong> {sc.triggeredRule}
                      </div>
                      <div className="mt-1">
                        <strong className="text-white">Reason:</strong> {sc.reasonDetail}
                      </div>
                    </div>
                    {sc.rejectionCodes.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {sc.rejectionCodes.map((rc) => (
                          <span
                            key={rc}
                            className="rounded-full bg-[#262626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white"
                          >
                            {rc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 border-t border-[#262626] pt-2 text-[11px] text-white/80">
                    <strong className="text-[#ccf381]">Follow-Up:</strong> {sc.recommendedHumanFollowUp}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. COMMERCIAL IMPACT SIMULATOR */}
      {subTab === 'commercial' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                <Calculator className="h-4 w-4 text-[#ccf381]" />
                Commercial Assumptions
              </h2>
              <div className="flex gap-1">
                {(['Conservative', 'Base', 'Optimistic'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPresetName(p);
                      setImpactInputs(COMMERCIAL_SCENARIO_PRESETS[p]);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      presetName === p
                        ? 'bg-[#ccf381] text-black'
                        : 'bg-[#262626] text-white/80 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs">
              {[
                { key: 'eligibleAccounts', label: 'Eligible Pilot Accounts', min: 300, max: 5000, step: 100 },
                { key: 'acceptanceRatePct', label: 'Rep Acceptance Rate (%)', min: 20, max: 80, step: 2 },
                { key: 'quoteConversionRatePct', label: 'Quote Generation Rate (%)', min: 25, max: 80, step: 2 },
                { key: 'winRateOnQuotedPct', label: 'Closed-Win Rate on Quotes (%)', min: 15, max: 50, step: 1 },
                { key: 'recurringAttachRatePct', label: 'Recurring ARR Attach Rate (%)', min: 10, max: 75, step: 2 },
                { key: 'incrementalAttributionPct', label: 'Incremental Attribution vs Control (%)', min: 30, max: 90, step: 5 },
              ].map((ctrl) => {
                const val = impactInputs[ctrl.key as keyof CommercialImpactInputs] as number;
                return (
                  <div key={ctrl.key}>
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{ctrl.label}</span>
                      <span className="font-mono font-bold text-[#ccf381]">{val}</span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) => {
                        setPresetName('Custom');
                        setImpactInputs((prev) => ({
                          ...prev,
                          [ctrl.key]: Number(e.target.value),
                        }));
                      }}
                      className="mt-1 w-full accent-[#ccf381]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white">
                Illustrative 6-Month Commercial Impact ({impactResult.scenarioLabel} Scenario)
              </h2>
              <span className="rounded-full bg-[#FF6B35]/20 px-3 py-0.5 text-[11px] font-bold text-orange-300">
                Modeled Planning Output · Not Realized Revenue
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5">
                <div className="text-[11px] text-[#a1a1aa]">Expected Won Deals</div>
                <div className="font-display mt-1 text-xl font-bold text-white">
                  {impactResult.expectedConvertedWon}
                </div>
                <div className="text-[10px] text-[#a1a1aa]">
                  From {impactResult.expectedOpportunities} detected opps
                </div>
              </div>
              <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5">
                <div className="text-[11px] text-[#a1a1aa]">Incremental 1-Time Rev</div>
                <div className="font-display mt-1 text-xl font-bold text-white">
                  {formatInrCompact(impactResult.incrementalOneTimeRevenueInr)}
                </div>
                <div className="text-[10px] text-[#a1a1aa]">No recurring double-count</div>
              </div>
              <div className="rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3.5">
                <div className="text-[11px] text-[#ccf381]">Annualized ARR Run-Rate</div>
                <div className="font-display mt-1 text-xl font-bold text-[#ccf381]">
                  {formatInrCompact(impactResult.incrementalAnnualizedArrInr)}
                </div>
                <div className="text-[10px] text-[#ccf381]/80">
                  6M Recognized: {formatInrCompact(impactResult.sixMonthRecognizedArrInr)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#7928ca]/40 bg-[#7928ca]/15 p-3.5">
                <div className="text-[11px] text-purple-200">6M Incremental Gross Profit</div>
                <div className="font-display mt-1 text-xl font-bold text-white">
                  {formatInrCompact(impactResult.incrementalGrossProfitInr)}
                </div>
                <div className="text-[10px] text-purple-200/80">
                  Costs: {formatInrCompact(impactResult.totalSixMonthCostsInr)}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-3.5 text-black">
                <div className="text-[11px] font-semibold text-black/60">Net Contribution &amp; ROI</div>
                <div className="font-display mt-1 text-xl font-bold text-black">
                  {formatInrCompact(impactResult.netContributionAfterCostsInr)}
                </div>
                <div className="text-[10px] font-bold text-black/70">
                  Illustrative ROI: {impactResult.illustrativeRoiPct}%
                </div>
              </div>
              <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5">
                <div className="text-[11px] text-[#a1a1aa]">Productivity &amp; Break-Even</div>
                <div className="font-display mt-1 text-sm font-bold text-white">
                  {formatInrCompact(impactResult.grossProfitPerSalespersonInr)} GP/Rep
                </div>
                <div className="text-[10px] text-[#a1a1aa]">
                  Break-even: {impactResult.breakEvenMonths ?? 'N/A'} mo · {impactResult.hoursSavedSixMonths}h saved
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5 text-[11px] text-white/80">
              <strong className="text-[#ccf381]">Wallet-Share &amp; Revenue Integrity:</strong> Total 6-month recognized revenue combines incremental one-time hardware/software with 50% prorated in-period ARR recognition. Where total customer IT spend is unavailable, pilot tracking uses proxy KPIs: Captured Spend/Account, Cross-Sell Revenue, Attach Rate, and Blueprint Completeness.
            </div>
          </div>
        </div>
      )}

      {/* 3. SCALE BENCHMARK LAB */}
      {subTab === 'benchmarks' && (
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
                <Gauge className="h-5 w-5 text-[#ccf381]" />
                Enterprise-Scale Benchmark Laboratory (18-Blueprint Catalogue)
              </h2>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                Reproducible seeded synthetic benchmarks (<code className="font-mono text-[#ccf381]">npm run benchmark</code> · seed <code className="font-mono">20261212</code>). Default shows measured Node v24.13.0 results (Intel Pentium 4417U 2.30GHz); run live in browser anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunBrowserBenchmark}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ccf381] px-4 py-2 text-xs font-bold text-black transition hover:scale-105"
            >
              <PlayCircle className="h-4 w-4" />
              Run Live Browser Benchmark (15 → 5,000)
            </button>
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#262626] bg-[#0a0a0a]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#262626] bg-[#1a1a1a] text-[11px] font-semibold text-[#a1a1aa]">
                <tr>
                  <th className="px-3 py-2.5">Accounts</th>
                  <th className="px-3 py-2.5">BPs</th>
                  <th className="px-3 py-2.5 text-right">Gen + Val (ms)</th>
                  <th className="px-3 py-2.5 text-right">Score (ms)</th>
                  <th className="px-3 py-2.5 text-right">Throughput</th>
                  <th className="px-3 py-2.5 text-right">P50 / P95 / P99 (ms)</th>
                  <th className="px-3 py-2.5 text-right">Eligible Opps</th>
                  <th className="px-3 py-2.5 text-right">Cross-BP Dups</th>
                  <th className="px-3 py-2.5 text-right">Rejected</th>
                  <th className="px-3 py-2.5 text-right">Heap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {displayBenchmarks.map((r) => (
                  <tr key={`${r.accountCount}-${r.blueprintCount}`}>
                    <td className="px-3 py-2.5 font-mono font-bold text-white">
                      {r.accountCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-white/80">{r.blueprintCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-white/80">
                      {(r.dataGenMs + r.validationMs).toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-purple-300">
                      {r.scoringMs.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-[#ccf381]">
                      {r.throughputAccountsPerSec.toLocaleString()} acc/s
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[#a1a1aa]">
                      {r.p50PerAccountMs} / {r.p95PerAccountMs} / {r.p99PerAccountMs}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-white">
                      {r.opportunityCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-white/80">
                      {r.duplicateSuppressedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-rose-300">
                      {r.guardrailRejectedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#a1a1aa]">
                      {r.heapUsedMb !== null ? `${r.heapUsedMb} MB` : 'Browser'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3.5 rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3.5 text-[11px] text-[#a1a1aa]">
            <strong className="text-white">Optimization &amp; Limitations Disclosure:</strong> Pre-indexing orders, contracts, and interactions by account ID plus caching segment-blueprint cohorts eliminated O(N²) scans, cutting 12,000-account × 18-blueprint scoring to ~2.86s. In-memory synthetic benchmarks do not measure DB I/O or multi-tenant API contention.
          </div>
        </div>
      )}

      {/* 4. WEIGHT SENSITIVITY & GRAPH BUNDLE OPTIMIZER */}
      {subTab === 'sensitivity' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                <SlidersHorizontal className="h-4 w-4 text-[#ccf381]" />
                Scoring Weight Sensitivity Analyzer
              </h2>
              <button
                type="button"
                onClick={() => setTestWeights(policy.weights)}
                className="text-xs font-semibold text-[#ccf381] hover:underline"
              >
                Reset Weights
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              {(
                [
                  ['blueprintGap', 'Blueprint Gap (25)'],
                  ['peerCohortAttach', 'Peer Attach (25)'],
                  ['purchaseRecency', 'Recency (15)'],
                  ['renewalProximity', 'Renewal (15)'],
                  ['segmentRelevance', 'Segment (10)'],
                  ['marginSuitability', 'Margin (10)'],
                ] as const
              ).map(([k, label]) => (
                <div key={k} className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-2.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#a1a1aa]">{label}</span>
                    <strong className="font-mono text-[#ccf381]">{testWeights[k]}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={5}
                    value={testWeights[k]}
                    onChange={(e) =>
                      setTestWeights((prev) => ({
                        ...prev,
                        [k]: Number(e.target.value),
                      }))
                    }
                    className="mt-1.5 w-full accent-[#ccf381]"
                  />
                </div>
              ))}
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto rounded-2xl border border-[#262626] bg-[#0a0a0a]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262626] bg-[#1a1a1a] text-[11px] text-[#a1a1aa]">
                  <tr>
                    <th className="px-3 py-2">New Rank</th>
                    <th className="px-3 py-2">Account / SKU</th>
                    <th className="px-3 py-2 text-right">Default</th>
                    <th className="px-3 py-2 text-right">Adjusted</th>
                    <th className="px-3 py-2 text-right">Rank Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {sensitivityRows.slice(0, 8).map((r) => (
                    <tr key={r.opp.id}>
                      <td className="px-3 py-2 font-mono font-bold text-white">#{r.newRank}</td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-white">{r.accountName}</div>
                        <div className="font-mono text-[10px] text-[#a1a1aa]">
                          {r.opp.recommendedSku}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-white/80">{r.origScore}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-[#ccf381]">
                        {r.newScore}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        <span
                          className={
                            r.rankDelta > 0
                              ? 'font-bold text-[#ccf381]'
                              : r.rankDelta < 0
                                ? 'font-bold text-rose-400'
                                : 'text-[#a1a1aa]'
                          }
                        >
                          {r.rankDelta > 0
                            ? `▲ +${r.rankDelta}`
                            : r.rankDelta < 0
                              ? `▼ ${r.rankDelta}`
                              : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bundle Optimizer */}
          <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-5">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold text-white">
              <Network className="h-4 w-4 text-[#ccf381]" />
              Constraint-Aware Solution Bundle Optimizer
            </h2>
            <p className="mt-1 text-[11px] text-[#a1a1aa]">
              Selects compliant SKU + service combinations maximizing completeness &amp; margin within budget.
            </p>

            <div className="mt-3.5 flex flex-col gap-2.5 text-xs">
              <select
                value={optAccountId}
                onChange={(e) => setOptAccountId(e.target.value)}
                className="rounded-xl border border-[#262626] bg-[#0a0a0a] px-3 py-2 font-medium text-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#121212]">
                    {a.name} ({a.segment})
                  </option>
                ))}
              </select>
              <select
                value={optBpId}
                onChange={(e) => setOptBpId(e.target.value)}
                className="rounded-xl border border-[#262626] bg-[#0a0a0a] px-3 py-2 font-medium text-white"
              >
                {blueprints.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#121212]">
                    {b.id}: {b.name}
                  </option>
                ))}
              </select>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#a1a1aa]">Customer Budget Cap</span>
                  <strong className="font-mono text-[#ccf381]">{formatInr(optBudgetInr)}</strong>
                </div>
                <input
                  type="range"
                  min={200000}
                  max={1800000}
                  step={50000}
                  value={optBudgetInr}
                  onChange={(e) => setOptBudgetInr(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#ccf381]"
                />
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3.5 text-xs">
              <div className="flex justify-between font-bold text-[#ccf381]">
                <span>
                  Completeness: {optimizerResult.completenessBeforePct}% →{' '}
                  {optimizerResult.completenessAfterPct}%
                </span>
                <span className="font-mono">
                  Margin {formatPct(optimizerResult.blendedMarginPct)}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-white">
                One-Time {formatInr(optimizerResult.oneTimeInr)} + ARR{' '}
                {formatInr(optimizerResult.arrInr)}
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-[11px] text-white/80">
                {optimizerResult.rationale.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. LEAKAGE-SAFE EVALUATION & DATA LINEAGE */}
      {subTab === 'evaluation' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldAlert className="h-4 w-4 text-[#ccf381]" />
                  Leakage-Safe Synthetic Evaluation ({evaluationSummary.trainCutoffIso} Cutoff)
                </h2>
                <p className="mt-0.5 text-[11px] text-[#a1a1aa]">
                  {evaluationSummary.datasetLabel} · Prediction Unit: {evaluationSummary.predictionUnit} · Parent/Child Grouped: Yes · Future Orders Excluded: Yes
                </p>
              </div>
              <span className="rounded-full bg-[#FF6B35]/20 px-3 py-0.5 text-[10px] font-bold text-orange-300">
                SYNTHETIC VERIFICATION ONLY
              </span>
            </div>

            <div className="mt-3.5 overflow-x-auto rounded-2xl border border-[#262626] bg-[#0a0a0a]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262626] bg-[#1a1a1a] text-[11px] text-[#a1a1aa]">
                  <tr>
                    <th className="px-3 py-2">Ranking Method</th>
                    <th className="px-3 py-2 text-right">Precision@5</th>
                    <th className="px-3 py-2 text-right">Recall@5</th>
                    <th className="px-3 py-2 text-right">NDCG@5</th>
                    <th className="px-3 py-2 text-right">Coverage</th>
                    <th className="px-3 py-2 text-right">Guardrail Violations</th>
                    <th className="px-3 py-2 text-right">Dup Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {evaluationSummary.baselines.map((b) => (
                    <tr key={b.methodName}>
                      <td className="px-3 py-2.5 font-bold text-white">
                        {b.methodName}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/90">{b.precisionAt5}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/90">{b.recallAt5}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/90">{b.ndcgAt5}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/90">{b.coveragePct}%</td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono font-bold ${
                          b.guardrailViolationRatePct > 0
                            ? 'text-rose-400'
                            : 'text-[#ccf381]'
                        }`}
                      >
                        {b.guardrailViolationRatePct}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-white/80">
                        {b.duplicateRatePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 flex flex-col gap-1 text-[11px] text-[#a1a1aa]">
              {evaluationSummary.adversarialNotes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-6">
              <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                <Database className="h-4 w-4 text-[#ccf381]" />
                Live Dataset Cleaning &amp; Normalization Report
              </h3>
              <div className="mt-3.5 grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3">
                  <div className="text-[10px] text-[#ccf381]">Valid Orders</div>
                  <div className="font-mono text-base font-bold text-white">
                    {validationReport.validOrdersCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
                  <div className="text-[10px] text-[#a1a1aa]">Dups Resolved</div>
                  <div className="font-mono text-base font-bold text-white">
                    {validationReport.duplicateOrdersResolvedCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
                  <div className="text-[10px] text-[#a1a1aa]">Quality Score</div>
                  <div className="font-mono text-base font-bold text-[#ccf381]">
                    {validationReport.overallQualityScore}/100
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1.5 text-[11px]">
                {validationReport.issues.map((iss, idx) => (
                  <div
                    key={`${iss.recordId}-${idx}`}
                    className="flex items-start gap-2 rounded-xl border border-[#262626] bg-[#0a0a0a] p-2.5"
                  >
                    <span className="rounded bg-[#262626] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#ccf381]">
                      {iss.code}
                    </span>
                    <span className="text-white/80">{iss.message}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-6">
              <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="h-4 w-4 text-[#ccf381]" />
                Traceable Cohort Ledger &amp; 6 Blueprints ({historicalRecords.length} Historical + {accounts.length} Active)
              </h3>
              <p className="mt-1 text-[11px] text-[#a1a1aa]">
                Every Layer-2 peer attach statistic is derived deterministically from active peer accounts (excluding target &amp; future records) plus {historicalRecords.length} trailing-12M historical records. Suppressed duplicates: {suppressedDuplicates.length}.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {blueprints.map((bp) => (
                  <div
                    key={bp.id}
                    className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#ccf381]">
                        {bp.id}
                      </span>
                      <span className="text-[10px] text-[#a1a1aa]">
                        {bp.slots.length} slots
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-white">{bp.name}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#ccf381]/30 bg-[#ccf381]/10 p-3 text-[11px] text-[#ccf381]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  12,000 accounts / 18 blueprints are scale-design assumptions benchmarked in-memory in Scale Benchmarks.
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3 text-[11px] text-[#a1a1aa]">
                <Cpu className="h-4 w-4 shrink-0 text-[#ccf381]" />
                <span>
                  SKUs normalized: {validationReport.normalizedSkusCount} · USD→INR converted: {validationReport.currencyConvertedCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
