import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  Gauge,
  Layers,
  Lock,
  Network,
  PlayCircle,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  ACCOUNTS,
  CONTRACTS,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SOLUTION_BLUEPRINTS,
} from '../data/seed';
import { computeInstalledBase } from '../engine/installedBase';
import { buildSolutionOpportunityGraph } from '../engine/solutionGraph';
import {
  COMMERCIAL_SCENARIO_PRESETS,
  computeCommercialImpact,
} from '../engine/commercialImpact';
import { formatInrCompact } from '../engine/formatters';

interface LandingPageProps {
  onLaunchPlatform: () => void;
  onStartJuryDemo: () => void;
  onOpenLabTab: () => void;
  onOpenPilotTab: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchPlatform,
  onStartJuryDemo,
  onOpenLabTab,
  onOpenPilotTab,
}) => {
  const [graphAccountId, setGraphAccountId] = useState<string>('ACC-001');
  const [graphBlueprintId, setGraphBlueprintId] = useState<string>('BP-01');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ZTNA-GATEWAY-100');

  const graphAccount =
    ACCOUNTS.find((a) => a.id === graphAccountId) ?? ACCOUNTS[0];
  const graphBlueprint =
    SOLUTION_BLUEPRINTS.find((b) => b.id === graphBlueprintId) ??
    SOLUTION_BLUEPRINTS[0];

  const domainGraph = useMemo(() => {
    const installed = computeInstalledBase(
      graphAccount,
      ORDER_LINES,
      CONTRACTS,
      PRODUCT_CATALOG,
    );
    const full = buildSolutionOpportunityGraph(
      [graphBlueprint],
      PRODUCT_CATALOG,
      graphAccount,
      installed,
    );
    const bpSkuSet = new Set(
      graphBlueprint.slots.flatMap((s) => [s.primarySku, ...s.alternativeSkus]),
    );
    const nodes = full.nodes.filter(
      (n) =>
        n.kind === 'ACCOUNT' ||
        n.kind === 'BLUEPRINT' ||
        bpSkuSet.has(n.id),
    );
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = full.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
    );
    return { nodes, edges };
  }, [graphAccount, graphBlueprint]);

  const baseImpact = useMemo(
    () => computeCommercialImpact(COMMERCIAL_SCENARIO_PRESETS.Base, 'Base'),
    [],
  );

  const selectedNode =
    domainGraph.nodes.find((n) => n.id === selectedNodeId) ??
    domainGraph.nodes[0];

  const connectedEdges = domainGraph.edges.filter(
    (e) => e.source === selectedNode?.id || e.target === selectedNode?.id,
  );

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 selection:bg-amber-400/30 selection:text-amber-100">
      {/* Subtle architectural grid overlay */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Executive Navigation */}
      <header className="relative z-20 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/10 text-amber-300">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  SolutionPulse
                </span>
                <span className="hidden rounded border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-300 sm:inline-block">
                  PS-1 · BEYOND DISTRIBUTION
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                B2B Wallet-Share &amp; Integrated Solution Intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onStartJuryDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Jury Demo
            </button>
            <button
              type="button"
              onClick={onLaunchPlatform}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Launch Platform
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* HERO SECTION */}
        <section className="grid grid-cols-1 items-center gap-10 py-12 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold tracking-widest text-amber-300 uppercase">
              CREATIVE NEWTECH LIMITED × E-CELL, IIT BOMBAY
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Turn every customer relationship into a growth engine.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Discover untapped opportunities. Sell integrated solutions. Grow recurring
              revenue. Without proportionally increasing sales headcount.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLaunchPlatform}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-400/10 transition hover:bg-amber-300"
              >
                Launch Intelligence Platform
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#architecture"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
              >
                Explore the Technology
              </a>

              <button
                type="button"
                onClick={onStartJuryDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-4 py-3 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
              >
                <Award className="h-4 w-4 text-amber-300" />
                Guided Jury Walkthrough
              </button>
            </div>

            {/* Evidence Strip — strictly factual */}
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-slate-800 pt-6">
              <div>
                <div className="font-mono text-lg font-bold text-white">
                  15 / 6 / 26
                </div>
                <div className="text-[11px] text-slate-400">
                  Synthetic Accounts · Blueprints · SKUs
                </div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-amber-300">
                  12,000 in ~2.9s
                </div>
                <div className="text-[11px] text-slate-400">
                  Measured Batch Benchmark (18 BPs)
                </div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-emerald-400">
                  6 Hard Gates
                </div>
                <div className="text-[11px] text-slate-400">
                  Pre-Ranking Margin &amp; Compat Guardrails
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Solution Opportunity Graph derived directly from domain model */}
          <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-5 shadow-2xl lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-amber-300" />
                <span className="text-xs font-bold tracking-wide text-white uppercase">
                  Live Solution Opportunity Graph (Domain-Derived)
                </span>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {domainGraph.nodes.length} Nodes · {domainGraph.edges.length} Edges
              </span>
            </div>

            {/* Interactive Controls */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                aria-label="Graph sample account"
                value={graphAccountId}
                onChange={(e) => setGraphAccountId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
              >
                {ACCOUNTS.slice(0, 6).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.segment})
                  </option>
                ))}
              </select>
              <select
                aria-label="Graph solution blueprint"
                value={graphBlueprintId}
                onChange={(e) => setGraphBlueprintId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
              >
                {SOLUTION_BLUEPRINTS.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.id}: {bp.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Interactive Node Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {domainGraph.nodes.map((node) => {
                const active = selectedNode?.id === node.id;
                const badgeCls =
                  node.kind === 'ACCOUNT'
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-200'
                    : node.kind === 'BLUEPRINT'
                      ? 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200'
                      : node.status === 'OWNED' || node.status === 'ACTIVE_CONTRACT'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : node.status === 'EXPIRING'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-slate-700 bg-slate-900/90 text-slate-200';
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${badgeCls} ${
                      active ? 'ring-2 ring-amber-400' : 'hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase opacity-80">
                      <span>{node.kind}</span>
                      {node.status && <span>{node.status}</span>}
                    </div>
                    <div className="mt-1 truncate font-mono text-xs font-bold">
                      {node.label}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] opacity-75">
                      {node.sublabel}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Edge Inspector */}
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-300">
                  Graph Relationships for{' '}
                  <span className="font-mono text-amber-300">
                    {selectedNode?.label}
                  </span>
                </span>
                <span className="text-[10px] text-slate-500">
                  Click any node to inspect
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {connectedEdges.slice(0, 6).map((edge) => (
                  <span
                    key={edge.id}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300"
                  >
                    {edge.source} →{' '}
                    <span className="font-bold text-amber-300">
                      [{edge.relation}]
                    </span>{' '}
                    → {edge.target}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: BUSINESS PROBLEM + 3-LAYER ARCHITECTURE */}
        <section id="architecture" className="border-t border-slate-800/80 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold tracking-widest text-amber-300 uppercase">
                Why Conventional CRM Falls Short
              </div>
              <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Three-Layer Explainable Architecture Built for B2B Distribution
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenLabTab}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
            >
              Inspect Rejection Lab &amp; Weights
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                Layer 1 · Hard Guardrails First
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Compatibility prerequisites, customer segment fit, active contract exclusion,
                data freshness, customer objections, and a configurable{' '}
                <strong className="text-slate-200">Gross-Margin Floor (14%)</strong> execute{' '}
                <em>before</em> ranking and cannot be overridden by score.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                Layer 2 · Bayesian Cohort Evidence
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Computes trailing-12M peer attach rates from traceable deployment records with
                Beta(2,2) smoothing and minimum cohort support (≥3). Isolates{' '}
                <code className="text-violet-300">UNKNOWN_DATA</code> from true product gaps.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                Layer 3 · Transparent Ranking &amp; Routing
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Decomposes 0–100 priority across blueprint criticality, peer attach, recency,
                renewal, segment, margin, and interactions. Deduplicates across blueprints and
                enforces a <strong className="text-slate-200">5-item rep queue</strong>.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 3: COMMERCIAL IMPACT, LIFECYCLE, SCALE & PILOT */}
        <section className="border-t border-slate-800/80 py-12">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-amber-300 uppercase">
                  Illustrative 6-Month Pilot Model (Base Scenario)
                </span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <h3 className="mt-2 text-xl font-bold text-white">
                Commercial Operating Leverage Without Adding Headcount
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Separates one-time hardware from prorated 6-month ARR recognition and annualized
                run-rate. Modeled illustrative planning numbers only—never claimed as realized
                revenue.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[11px] text-slate-400">
                    Modeled 1-Time + 6M ARR
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {formatInrCompact(baseImpact.totalSixMonthRecognizedRevenueInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
                  <div className="text-[11px] text-emerald-300">
                    Annualized ARR Run-Rate
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                    {formatInrCompact(baseImpact.incrementalAnnualizedArrInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[11px] text-slate-400">
                    Net Contribution (After Costs)
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-amber-300">
                    {formatInrCompact(baseImpact.netContributionAfterCostsInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[11px] text-slate-400">
                    Closed-Revenue Lifecycle
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-200">
                    ASSIGNED → QUOTED → WON → INVOICE SETTLED
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0c1220] p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-indigo-300 uppercase">
                  Jury Verification &amp; Evidence Hub
                </span>
                <Gauge className="h-4 w-4 text-amber-300" />
              </div>
              <h3 className="mt-2 text-xl font-bold text-white">
                Built for Technical Skepticism &amp; Executive Governance
              </h3>

              <div className="mt-4 flex flex-col gap-2.5 text-xs">
                {[
                  {
                    icon: FlaskConical,
                    title: '9-Scenario Recommendation Rejection Lab',
                    desc: 'Live execution proving low-margin blocks, compatibility mismatches, active contracts, unknown data & capacity caps.',
                  },
                  {
                    icon: Layers,
                    title: 'Measured 12,000-Account Scale Benchmark',
                    desc: 'Reproducible Node/CLI benchmark: 12,000 accounts × 18 blueprints scored in ~2.86s (~4,191 acc/s, P50 0.09ms).',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Six-Month Pilot Gates & DPDP Assessment',
                    desc: 'Proposed +15% cross-sell, +10pp attach, ≥80% adoption, ≥95% SLA & data completeness thresholds with Scale/Iterate/Stop logic.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                  >
                    <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <div className="font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FINAL JURY CTA & HONEST BOUNDARY FOOTER */}
        <section className="mb-10 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-[#0f172a] via-[#131d36] to-[#0f172a] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <CheckCircle2 className="h-4 w-4" />
                Zero Login Friction · Deterministic Local Fallback Included
              </div>
              <h2 className="mt-2 text-2xl font-extrabold text-white">
                Inspect the Live Decision Cockpit
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
                Disclaimer: Prototype operates exclusively on synthetic B2B records and does not
                access Creative Newtech production ERP, CRM, or PII. Policy defaults (14% margin
                floor, 70/30 credit split, 48h SLA) are proposed demonstration assumptions.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onStartJuryDemo}
                className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
              >
                Start Guided Jury Demo
              </button>
              <button
                type="button"
                onClick={onOpenPilotTab}
                className="rounded-xl border border-slate-600 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Pilot &amp; Regulatory Fit
              </button>
              <button
                type="button"
                onClick={onLaunchPlatform}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Launch Intelligence Platform
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
