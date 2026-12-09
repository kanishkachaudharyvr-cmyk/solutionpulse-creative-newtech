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

  // Commercial Impact Simulator state
  const [presetName, setPresetName] = useState<
    'Conservative' | 'Base' | 'Optimistic' | 'Custom'
  >('Base');
  const [impactInputs, setImpactInputs] = useState<CommercialImpactInputs>(
    COMMERCIAL_SCENARIO_PRESETS.Base,
  );

  // Live Benchmark runner state
  const [liveBenchmarks, setLiveBenchmarks] = useState<ScaleBenchmarkRow[] | null>(
    null,
  );

  // Weight sensitivity & bundle optimizer state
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

  // Weight sensitivity ranking comparison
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

  // Graph bundle optimizer preview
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
      {/* Sub-navigation bar inside Intelligence & Evidence Lab */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div>
          <div className="text-xs font-bold text-slate-900">
            Intelligence &amp; Evidence Laboratory
          </div>
          <div className="text-[11px] text-slate-500">
            Live engine decision audits, commercial impact, 12k-account scale benchmarks, sensitivity &amp; leakage-safe evaluation
          </div>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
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
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                subTab === tab.id
                  ? 'bg-slate-900 text-amber-300 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. RECOMMENDATION REJECTION LAB (PHASE 6) */}
      {subTab === 'rejection' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FlaskConical className="h-5 w-5 text-indigo-600" />
                Recommendation Rejection Lab (9 Reproducible Engine Scenarios)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Executes the live recommendation engine (not static cards) to demonstrate both eligible bundles and why unsafe/low-margin/unsupported pitches are blocked.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
              Active Margin Floor: {policy.marginFloorPct}% · Min Cohort: {policy.minCohortSupport}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rejectionScenarios.map((sc) => {
              const badgeCls =
                sc.finalDecision === 'ELIGIBLE'
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                  : sc.finalDecision === 'HELD_UNKNOWN'
                    ? 'bg-violet-100 text-violet-900 border-violet-200'
                    : sc.finalDecision === 'INSUFFICIENT_DATA'
                      ? 'bg-violet-100 text-violet-900 border-violet-200'
                      : sc.finalDecision === 'DEFERRED_CAPACITY'
                        ? 'bg-amber-100 text-amber-900 border-amber-200'
                        : 'bg-rose-100 text-rose-900 border-rose-200';

              return (
                <div
                  key={sc.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{sc.title}</span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                      >
                        {sc.finalDecision}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-indigo-700">
                      {sc.accountName} · {sc.sku} ({sc.blueprintId})
                    </div>
                    <div className="mt-2 rounded bg-white p-2 text-[11px] text-slate-600">
                      <div>
                        <strong>Input:</strong> {sc.inputSummary}
                      </div>
                      <div className="mt-1">
                        <strong>Rule:</strong> {sc.triggeredRule}
                      </div>
                      <div className="mt-1">
                        <strong>Reason:</strong> {sc.reasonDetail}
                      </div>
                    </div>
                    {sc.rejectionCodes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {sc.rejectionCodes.map((rc) => (
                          <span
                            key={rc}
                            className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-800"
                          >
                            {rc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 border-t border-slate-200 pt-2 text-[11px] text-slate-700">
                    <strong>Human Follow-Up:</strong> {sc.recommendedHumanFollowUp}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. COMMERCIAL IMPACT SIMULATOR (PHASE 7) */}
      {subTab === 'commercial' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Calculator className="h-4 w-4 text-indigo-600" />
                Commercial Assumptions &amp; Presets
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
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${
                      presetName === p
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
                      <span className="font-semibold text-slate-700">{ctrl.label}</span>
                      <span className="font-mono font-bold text-indigo-700">{val}</span>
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
                      className="mt-1 w-full accent-indigo-600"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Illustrative 6-Month Commercial Impact ({impactResult.scenarioLabel} Scenario)
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                Modeled Planning Output · Not Realized Revenue
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Expected Won Deals</div>
                <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
                  {impactResult.expectedConvertedWon}
                </div>
                <div className="text-[10px] text-slate-500">
                  From {impactResult.expectedOpportunities} detected opps
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Incremental 1-Time Rev</div>
                <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
                  {formatInrCompact(impactResult.incrementalOneTimeRevenueInr)}
                </div>
                <div className="text-[10px] text-slate-500">No recurring double-count</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="text-[11px] text-emerald-700">Annualized ARR Run-Rate</div>
                <div className="mt-1 font-mono text-lg font-extrabold text-emerald-900">
                  {formatInrCompact(impactResult.incrementalAnnualizedArrInr)}
                </div>
                <div className="text-[10px] text-emerald-700">
                  6M Recognized: {formatInrCompact(impactResult.sixMonthRecognizedArrInr)}
                </div>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
                <div className="text-[11px] text-indigo-700">6M Incremental Gross Profit</div>
                <div className="mt-1 font-mono text-lg font-extrabold text-indigo-950">
                  {formatInrCompact(impactResult.incrementalGrossProfitInr)}
                </div>
                <div className="text-[10px] text-indigo-700">
                  Costs: {formatInrCompact(impactResult.totalSixMonthCostsInr)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-900 bg-slate-900 p-3 text-white">
                <div className="text-[11px] text-slate-300">Net Contribution &amp; ROI</div>
                <div className="mt-1 font-mono text-lg font-extrabold text-amber-300">
                  {formatInrCompact(impactResult.netContributionAfterCostsInr)}
                </div>
                <div className="text-[10px] text-slate-300">
                  Illustrative ROI: {impactResult.illustrativeRoiPct}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Productivity &amp; Break-Even</div>
                <div className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                  {formatInrCompact(impactResult.grossProfitPerSalespersonInr)} GP/Rep
                </div>
                <div className="text-[10px] text-slate-500">
                  Break-even: {impactResult.breakEvenMonths ?? 'N/A'} mo · {impactResult.hoursSavedSixMonths}h saved
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-950">
              <strong>Wallet-Share &amp; Revenue Integrity:</strong> Total 6-month recognized revenue combines incremental one-time hardware/software with 50% prorated in-period ARR recognition (avoiding full-year ARR inflation). Where customer total IT spend is unavailable, pilot performance uses proxy metrics: Captured Spend/Account, Cross-Sell Revenue, Solution Attach Rate, and Blueprint Completeness.
            </div>
          </div>
        </div>
      )}

      {/* 3. SCALE BENCHMARK LAB (PHASE 8) */}
      {subTab === 'benchmarks' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Gauge className="h-5 w-5 text-indigo-600" />
                Enterprise-Scale Benchmark Laboratory (18-Blueprint Catalogue)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Reproducible seeded synthetic benchmarks (<code className="font-mono">npm run benchmark</code> · seed <code className="font-mono">20261212</code>). Default table shows measured Node v24.13.0 results (Intel Pentium 4417U 2.30GHz); click below to run live in your browser.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunBrowserBenchmark}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-slate-800"
            >
              <PlayCircle className="h-4 w-4" />
              Run Live Browser Benchmark (15 → 5,000)
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Accounts</th>
                  <th className="px-3 py-2">BPs</th>
                  <th className="px-3 py-2 text-right">Gen + Val (ms)</th>
                  <th className="px-3 py-2 text-right">Score (ms)</th>
                  <th className="px-3 py-2 text-right">Throughput</th>
                  <th className="px-3 py-2 text-right">P50 / P95 / P99 (ms)</th>
                  <th className="px-3 py-2 text-right">Eligible Opps</th>
                  <th className="px-3 py-2 text-right">Cross-BP Dups</th>
                  <th className="px-3 py-2 text-right">Rejected</th>
                  <th className="px-3 py-2 text-right">Heap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayBenchmarks.map((r) => (
                  <tr key={`${r.accountCount}-${r.blueprintCount}`}>
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">
                      {r.accountCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 font-mono">{r.blueprintCount}</td>
                    <td className="px-3 py-2 text-right font-mono">
                      {(r.dataGenMs + r.validationMs).toFixed(1)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-indigo-700">
                      {r.scoringMs.toFixed(1)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                      {r.throughputAccountsPerSec.toLocaleString()} acc/s
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px]">
                      {r.p50PerAccountMs} / {r.p95PerAccountMs} / {r.p99PerAccountMs}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {r.opportunityCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {r.duplicateSuppressedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {r.guardrailRejectedCount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {r.heapUsedMb !== null ? `${r.heapUsedMb} MB` : 'Browser'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
            <strong>Optimization &amp; Limitations Disclosure:</strong> Pre-indexing orders, contracts, and interactions by account ID plus caching segment-blueprint cohorts eliminated O(N²) scans, cutting 12,000-account × 18-blueprint scoring to ~2.86s. These in-memory synthetic benchmarks do not claim production database I/O, ERP API latency, or multi-tenant concurrency readiness.
          </div>
        </div>
      )}

      {/* 4. WEIGHT SENSITIVITY & GRAPH BUNDLE OPTIMIZER (PHASE 2 & 3) */}
      {subTab === 'sensitivity' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Weight Sensitivity */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                Scoring Weight Sensitivity Analyzer
              </h2>
              <button
                type="button"
                onClick={() => setTestWeights(policy.weights)}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Reset Weights
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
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
                <div key={k} className="rounded-lg bg-slate-50 p-2">
                  <div className="flex justify-between text-[11px]">
                    <span>{label}</span>
                    <strong className="font-mono">{testWeights[k]}</strong>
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
                    className="mt-1 w-full accent-indigo-600"
                  />
                </div>
              ))}
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-2 py-2">New Rank</th>
                    <th className="px-2 py-2">Account / SKU</th>
                    <th className="px-2 py-2 text-right">Default</th>
                    <th className="px-2 py-2 text-right">Adjusted</th>
                    <th className="px-2 py-2 text-right">Rank Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sensitivityRows.slice(0, 8).map((r) => (
                    <tr key={r.opp.id}>
                      <td className="px-2 py-2 font-mono font-bold">#{r.newRank}</td>
                      <td className="px-2 py-2">
                        <div className="font-semibold text-slate-900">{r.accountName}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {r.opp.recommendedSku}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{r.origScore}</td>
                      <td className="px-2 py-2 text-right font-mono font-bold text-indigo-700">
                        {r.newScore}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">
                        <span
                          className={
                            r.rankDelta > 0
                              ? 'text-emerald-700 font-bold'
                              : r.rankDelta < 0
                                ? 'text-rose-600 font-bold'
                                : 'text-slate-400'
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

          {/* Constraint-Aware Bundle Optimizer */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Network className="h-4 w-4 text-indigo-600" />
              Constraint-Aware Solution Bundle Optimizer
            </h2>
            <p className="mt-1 text-[11px] text-slate-500">
              Selects compliant SKU + service combinations maximizing completeness &amp; margin within budget.
            </p>

            <div className="mt-3 flex flex-col gap-2 text-xs">
              <select
                value={optAccountId}
                onChange={(e) => setOptAccountId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.segment})
                  </option>
                ))}
              </select>
              <select
                value={optBpId}
                onChange={(e) => setOptBpId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
              >
                {blueprints.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id}: {b.name}
                  </option>
                ))}
              </select>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Customer Budget Cap</span>
                  <strong className="font-mono">{formatInr(optBudgetInr)}</strong>
                </div>
                <input
                  type="range"
                  min={200000}
                  max={1800000}
                  step={50000}
                  value={optBudgetInr}
                  onChange={(e) => setOptBudgetInr(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 text-xs">
              <div className="flex justify-between font-bold text-indigo-950">
                <span>
                  Completeness: {optimizerResult.completenessBeforePct}% →{' '}
                  {optimizerResult.completenessAfterPct}%
                </span>
                <span className="font-mono">
                  Margin {formatPct(optimizerResult.blendedMarginPct)}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-700">
                One-Time {formatInr(optimizerResult.oneTimeInr)} + ARR{' '}
                {formatInr(optimizerResult.arrInr)}
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-[11px] text-slate-700">
                {optimizerResult.rationale.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. LEAKAGE-SAFE EVALUATION & DATA LINEAGE (PHASE 1 & 9) */}
      {subTab === 'evaluation' && (
        <div className="flex flex-col gap-4">
          {/* Synthetic Evaluation Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldAlert className="h-4 w-4 text-indigo-600" />
                  Leakage-Safe Synthetic Evaluation ({evaluationSummary.trainCutoffIso} Cutoff)
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {evaluationSummary.datasetLabel} · Prediction Unit: {evaluationSummary.predictionUnit} · Parent/Child Grouped: Yes · Future Orders Excluded: Yes
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                SYNTHETIC VERIFICATION ONLY
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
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
                <tbody className="divide-y divide-slate-100">
                  {evaluationSummary.baselines.map((b) => (
                    <tr key={b.methodName}>
                      <td className="px-3 py-2 font-bold text-slate-900">
                        {b.methodName}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{b.precisionAt5}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.recallAt5}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.ndcgAt5}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.coveragePct}%</td>
                      <td
                        className={`px-3 py-2 text-right font-mono font-bold ${
                          b.guardrailViolationRatePct > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {b.guardrailViolationRatePct}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {b.duplicateRatePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 flex flex-col gap-1 text-[11px] text-slate-600">
              {evaluationSummary.adversarialNotes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
            </ul>
          </div>

          {/* Data Cleaning & Validation Audit */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Database className="h-4 w-4 text-indigo-600" />
                Live Dataset Cleaning &amp; Normalization Report
              </h3>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-emerald-50 p-2.5">
                  <div className="text-[10px] text-emerald-700">Valid Orders</div>
                  <div className="font-mono text-base font-bold text-emerald-950">
                    {validationReport.validOrdersCount}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">Dups Resolved</div>
                  <div className="font-mono text-base font-bold text-slate-900">
                    {validationReport.duplicateOrdersResolvedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-indigo-50 p-2.5">
                  <div className="text-[10px] text-indigo-700">Quality Score</div>
                  <div className="font-mono text-base font-bold text-indigo-950">
                    {validationReport.overallQualityScore}/100
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1.5 text-[11px]">
                {validationReport.issues.map((iss, idx) => (
                  <div
                    key={`${iss.recordId}-${idx}`}
                    className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2"
                  >
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      {iss.code}
                    </span>
                    <span className="text-slate-700">{iss.message}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Layers className="h-4 w-4 text-indigo-600" />
                Traceable Cohort Ledger &amp; 6 Blueprints ({historicalRecords.length} Historical + {accounts.length} Active)
              </h3>
              <p className="mt-1 text-[11px] text-slate-600">
                Every Layer-2 peer attach statistic is derived deterministically from active peer accounts (excluding target &amp; future records) plus {historicalRecords.length} trailing-12M historical records. Total suppressed cross-division/blueprint duplicates: {suppressedDuplicates.length}.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {blueprints.map((bp) => (
                  <div
                    key={bp.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-indigo-700">
                        {bp.id}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {bp.slots.length} slots
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">{bp.name}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-[11px] text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  12,000 accounts / 18 blueprints are explicitly marked as scale-design assumptions, benchmarked in-memory in the Scale Benchmarks tab.
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-700">
                <Cpu className="h-4 w-4 shrink-0 text-slate-600" />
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
