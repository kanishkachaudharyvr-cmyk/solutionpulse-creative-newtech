import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Compass,
  PlayCircle,
  Shield,
} from 'lucide-react';

interface PilotGovernanceViewProps {
  onStartDemoWalkthrough: () => void;
}

const RISKS = [
  {
    risk: 'Incomplete data',
    mitigation: 'Quality scoring, source lineage, UNKNOWN_DATA handling & exception review',
  },
  {
    risk: 'Incorrect matching',
    mitigation: 'Approved master identifiers, deterministic matching & manual review',
  },
  {
    risk: 'False positives',
    mitigation: 'Layer-1 compatibility constraints, minimum cohort support & human approval',
  },
  {
    risk: 'Margin erosion',
    mitigation: 'Configurable gross-margin floor guardrail that cannot be overridden by score',
  },
  {
    risk: 'Sales resistance',
    mitigation: 'Transparent assignment logic, 70/30 credit attribution & immutable audit trail',
  },
  {
    risk: 'Low adoption',
    mitigation: '5-item capped rep queue, signal-to-draft-quote friction reduction & adoption telemetry',
  },
  {
    risk: 'Privacy / access',
    mitigation: 'Data minimisation, role-based access, least privilege & retention controls',
  },
];

export const PilotGovernanceView: React.FC<PilotGovernanceViewProps> = ({
  onStartDemoWalkthrough,
}) => {
  return (
    <div className="flex flex-col gap-5">
      {/* 6-Month Pilot & Commercial Proof (PS-1 Requirement 5) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Six-Month Pilot &amp; Commercial Proof Plan (PS-1 Requirement 5)
            </h2>
          </div>
          <button
            type="button"
            onClick={onStartDemoWalkthrough}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <PlayCircle className="h-4 w-4" />
            Launch Apex Infra Walkthrough
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="font-bold text-slate-900">
              Matched-Cohort Experiment Design
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              Illustrative planning scenario: <strong>1,500 pilot accounts</strong> exposed
              to SolutionPulse vs. <strong>1,500 matched control accounts</strong> on the
              existing sales process (subject to eligible population, baseline variance, and
              power analysis). Stratify by segment, account size, historical spend, product
              mix, and prior purchasing recency.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="font-bold text-slate-900">
              Attribution &amp; Commercial KPIs
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              Use <strong>difference-in-differences (DiD)</strong> where parallel-trends
              assumptions hold; otherwise use cautious matched-cohort comparison. Track
              cross-sell revenue, multi-SKU attach, net-new ARR/AMC attach, incremental gross
              margin, quote conversion, 48h SLA adherence, and rep adoption — separating
              one-time hardware from recurring revenue.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="font-bold text-slate-900">Scale / Iterate / Stop Gates</div>
            <ul className="mt-1.5 flex flex-col gap-1.5 text-slate-700">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  <strong>Scale:</strong> Incremental gross-margin contribution, adoption, data
                  quality, and SLA gates met.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  <strong>Iterate:</strong> Usage is strong, but blueprint relevance or quote
                  conversion needs tuning.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span>
                  <strong>Stop / Redesign:</strong> Persistent poor data quality, negative
                  margin, low adoption, or governance risk.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Risks & Mitigations + Assumptions & Limitations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Risk Register &amp; Built-In Mitigations
            </h3>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Risk</th>
                  <th className="py-2 pl-2">Mitigation in SolutionPulse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RISKS.map((r) => (
                  <tr key={r.risk}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {r.risk}
                    </td>
                    <td className="py-2.5 pl-2 text-slate-600">{r.mitigation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            Explicit Assumptions &amp; Prototype Boundaries
          </h3>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-700">
            {[
              'All prototype records are 100% synthetic; no Creative Newtech production ERP, CRM, or GST/PAN data is accessed.',
              'Prototype scope is 15 accounts and 6 blueprints; 12,000 accounts and 18 blueprints are scale-design assumptions.',
              '70/30 credit attribution and 48-hour SLA are proposed demo policies requiring company approval before production.',
              'Prioritisation scores rank opportunities; they do not guarantee purchase demand.',
              'Local-state actions (accept, draft quote, SLA breach simulation) run deterministically in-browser; production requires backend scheduler, notifications & RBAC.',
            ].map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5"
              >
                <span className="font-mono text-[11px] font-bold text-indigo-600">
                  0{idx + 1}
                </span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recommended Judge Walkthrough Checklist */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-5 text-xs text-indigo-950">
        <div className="font-bold">Recommended End-to-End Demo Walkthrough</div>
        <ol className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            '1. Open Salesperson persona and select Apex Infra Systems (OPP-APEX-BP01).',
            '2. Inspect installed NGFW-PRO-400 + SWT-CORE-48P and compatible gap ZTNA-GATEWAY-100.',
            '3. Review 0–100 weighted breakdown, peer evidence (9/11 SIs), and Layer-1 guardrails.',
            '4. Accept opportunity to lock 70/30 ownership (Aarav Mehta + Sneha Iyer).',
            '5. Toggle AMC-NET-24X7 / WIFI7-AP-ENT, recalculate one-time vs ARR, and generate draft quote.',
            '6. Switch to Sales Head, trigger Simulate 48h Breach, and inspect Audit Log reassignment.',
          ].map((step) => (
            <li
              key={step}
              className="rounded-lg border border-indigo-200/80 bg-white p-2.5 font-medium text-slate-800"
            >
              {step}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
