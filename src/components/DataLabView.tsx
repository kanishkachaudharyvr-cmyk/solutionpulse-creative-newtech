import React from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import {
  Account,
  ContractAnnuity,
  Opportunity,
  OrderLine,
  ProductSku,
  SolutionBlueprint,
} from '../types/domain';
import { formatInr } from '../engine/formatters';

interface DataLabViewProps {
  accounts: Account[];
  orderLines: OrderLine[];
  contracts: ContractAnnuity[];
  catalog: ProductSku[];
  blueprints: SolutionBlueprint[];
  opportunities: Opportunity[];
  suppressedDuplicates: Opportunity[];
}

export const DataLabView: React.FC<DataLabViewProps> = ({
  accounts,
  orderLines,
  contracts,
  catalog,
  blueprints,
  opportunities,
  suppressedDuplicates,
}) => {
  const entities = [
    {
      name: 'Account',
      count: accounts.length,
      fields: 'IDs, parent, segment, industry, region, lineage',
      purpose: 'Identity, parent-child hierarchy, cohorting',
    },
    {
      name: 'Order Line',
      count: orderLines.length,
      fields: 'Order/account/SKU IDs, qty, date, net value, division, qualityFlag',
      purpose: 'Purchase history & installed-base derivation',
    },
    {
      name: 'Product / SKU',
      count: catalog.length,
      fields: 'SKU, category, division, margin %, compatibilityTags, billingCycle',
      purpose: 'Installed base, margin guardrail & Layer-1 constraints',
    },
    {
      name: 'Contract / Annuity',
      count: contracts.length,
      fields: 'Contract, account, SKU, start/renewal dates, ARR, status',
      purpose: 'Renewal proximity & recurring ARR/AMC protection',
    },
    {
      name: 'Blueprint',
      count: blueprints.length,
      fields: 'ID, required/optional/annuity slots, primary & alt SKUs',
      purpose: 'Reference architecture completeness',
    },
    {
      name: 'Opportunity',
      count: opportunities.length + suppressedDuplicates.length,
      fields: 'ID, dedupKey, gap slot, score breakdown, reason codes, status',
      purpose: 'Explainable recommendation lifecycle',
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Banner: Prototype vs Scale-Design Disclosure */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
        <div className="font-bold">
          Synthetic Dataset &amp; Scale-Design Transparency
        </div>
        <p className="mt-1 leading-relaxed text-amber-900">
          This prototype operates strictly on <strong>synthetic data</strong> ({accounts.length}{' '}
          curated accounts across 4 segments and {blueprints.length} implemented reference
          architectures) and does not access Creative Newtech production ERP, CRM, or GST/PAN
          records. A production scale-design assumption models{' '}
          <strong>12,000 accounts and an 18-blueprint catalogue</strong>; these are design
          assumptions, not claims that the prototype currently contains or has validated them.
        </p>
      </div>

      {/* Section 1: 8-Entity Data Model & Data Preparation Pipeline */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              1. Unified Customer 360 Data Model (PS-1 Requirement 1)
            </h2>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="px-2 py-2 text-right">Prototype Rows</th>
                  <th className="px-3 py-2">Core Fields</th>
                  <th className="py-2 pl-2">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entities.map((e) => (
                  <tr key={e.name}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {e.name}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono font-semibold text-indigo-700">
                      {e.count}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      {e.fields}
                    </td>
                    <td className="py-2.5 pl-2 text-[11px] text-slate-700">
                      {e.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Cross-Division Cleaning &amp; Unification Pipeline
            </h2>
          </div>
          <ol className="mt-3 flex flex-col gap-2 text-xs text-slate-700">
            {[
              'Validate schema & ISO timestamps across SAP-ERP, Tally-Bridge, and ZohoCRM feeds.',
              'Standardise SKU and account IDs; resolve duplicates using approved master identifiers.',
              'Build parent/child account hierarchy (e.g., Apex Infra Systems → Apex Infra South).',
              'Map SKU compatibility tags & segment rules before scoring.',
              'Derive installed base strictly from VALID records; isolate UNKNOWN_FIELD records so missing data is never auto-pitched as a missing product.',
              'Preserve source lineage & completeness score per account.',
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-2 rounded-lg bg-slate-50 p-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Section 2: 6 Implemented Reference Architectures */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            6 Implemented Reference Architectures (Solution Blueprints)
          </h2>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {blueprints.map((bp) => (
            <div
              key={bp.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                  {bp.id}
                </span>
                <span className="text-[11px] font-semibold text-indigo-700">
                  {bp.division}
                </span>
              </div>
              <div className="mt-2 font-bold text-slate-900">{bp.name}</div>
              <p className="mt-1 text-[11px] text-slate-600">{bp.description}</p>
              <div className="mt-2.5 flex flex-wrap gap-1">
                {bp.slots.map((s) => (
                  <span
                    key={s.slotId}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      s.role === 'REQUIRED'
                        ? 'bg-indigo-100 text-indigo-800'
                        : s.role === 'ANNUITY'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {s.label} ({s.role})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Scoring Architecture & Offline Evaluation Protocol (PS-1 Requirement 2) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              3-Layer Explainable Detection Engine (PS-1 Requirement 2)
            </h2>
          </div>
          <div className="mt-3 flex flex-col gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="font-bold text-slate-900">
                Layer 1 — Hard Constraints (Pre-Ranking Gate)
              </div>
              <p className="mt-1 text-slate-600">
                SKU compatibility tags, segment suitability, active contract exclusion, and
                configurable gross-margin floor. Cannot be overridden by a high score.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="font-bold text-slate-900">
                Layer 2 — Peer-Cohort Signals &amp; Minimum Support
              </div>
              <p className="mt-1 text-slate-600">
                Calculates attach frequency across comparable accounts in the trailing 12M
                window. Requires minimum support (≥3 peers) or emits{' '}
                <code className="rounded bg-violet-100 px-1 text-violet-900">
                  INSUFFICIENT_DATA
                </code>
                .
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="font-bold text-slate-900">
                Layer 3 — Transparent Weighted Score (0–100)
              </div>
              <p className="mt-1 text-slate-600">
                Blueprint Gap (25) + Peer Attach (25) + Recency (15) + Renewal Proximity (15) +
                Segment Fit (10) + Margin Headroom (10). Supervised propensity ML is only
                adopted once labelled outcome logs exist.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Offline Evaluation Protocol (Leakage-Safe Verification)
            </h2>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Prediction Unit:</strong> (account × eligible blueprint gap) with fixed
                90-day future acceptance/quote/win outcome label.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Chronological Split &amp; No Leakage:</strong> Strict train / validation /
                held-out future test windows; exclude future orders &amp; post-outcome status.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Hierarchy Grouping:</strong> Parent and child accounts kept in the same
                split to prevent cross-entity leakage.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Baselines &amp; Metrics:</strong> Benchmark against rule-only,
                common-cohort, and manual-priority baselines using Precision@10, NDCG@10, Brier
                score (for calibrated probability outputs), incremental margin, and ARR/AMC attach.
              </span>
            </li>
          </ul>
          <div className="mt-3 rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-600">
            Note: No backtest Precision@10 / NDCG@10 numbers are fabricated here — metrics are
            reported only after executing the protocol on labelled historical ERP/CRM data. Total
            curated catalog value across {catalog.length} SKUs:{' '}
            {formatInr(catalog.reduce((s, p) => s + p.unitPriceInr, 0))}.
          </div>
        </div>
      </div>
    </div>
  );
};
