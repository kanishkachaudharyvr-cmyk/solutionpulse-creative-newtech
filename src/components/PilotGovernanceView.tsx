import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Compass,
  Lock,
  PlayCircle,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_SIMULATED_PILOT_METRICS,
  evaluatePilotDecision,
  PilotMetricsInput,
} from '../engine/pilotGovernance';

interface PilotGovernanceViewProps {
  onStartDemoWalkthrough: () => void;
}

const RISKS = [
  {
    risk: 'Incomplete / Stale ERP Data',
    severity: 'High',
    mitigation: 'Quality scoring, freshness gate (≤120d), UNKNOWN_DATA isolation & rep verification',
    residual: 'Low–Medium',
    status: 'Implemented (Client Engine)',
  },
  {
    risk: 'Incorrect Entity Matching',
    severity: 'Medium',
    mitigation: 'Canonical SKU alias normalization, master IDs, conflicting-record quarantine',
    residual: 'Low',
    status: 'Implemented (Client Engine)',
  },
  {
    risk: 'False Positives / Bad Pitches',
    severity: 'High',
    mitigation: '6 Layer-1 hard constraints, Beta(2,2) smoothing, min cohort ≥3 & objection hold',
    residual: 'Low',
    status: 'Implemented (Client Engine)',
  },
  {
    risk: 'Margin Erosion from Promos',
    severity: 'High',
    mitigation: 'Configurable gross-margin floor (default 14%) that cannot be overridden by score',
    residual: 'Low',
    status: 'Implemented (Live Slider)',
  },
  {
    risk: 'Cross-Division Turf Resistance',
    severity: 'High',
    mitigation: 'Canonical commercial dedup, 1 Lead + Specialist, configurable 70/30 credit split',
    residual: 'Medium (Policy Sign-Off)',
    status: 'Proposed Demo Policy',
  },
  {
    risk: 'Sales Rep Fatigue / Low Adoption',
    severity: 'Medium',
    mitigation: '5-item queue cap, deferred backlog safety, 1-click Draft BOM CSV/Print export',
    residual: 'Low–Medium',
    status: 'Implemented',
  },
  {
    risk: 'Unauthorized Access / Audit Tampering',
    severity: 'High',
    mitigation: 'Production requires SSO/RBAC, server-enforced policy locks & append-only DB audit',
    residual: 'High in Client Prototype',
    status: 'Simulated (Production Req)',
  },
];

const CAPABILITY_MATRIX = [
  {
    capability: 'Customer 360, Unknown-Data Isolation & Validation',
    state: 'Implemented',
    detail: 'Canonical normalization, duplicate order resolution, UNKNOWN_DATA protection in browser engine.',
  },
  {
    capability: '3-Layer Scoring, Graph Optimizer & Rejection Lab',
    state: 'Implemented',
    detail: 'Deterministic guardrails, Bayesian-smoothed cohort engine, 9-scenario Rejection Lab.',
  },
  {
    capability: 'Full Lifecycle, Quote BOM & 48h SLA Reassignment',
    state: 'Simulated (Local State)',
    detail: 'Runs deterministically in-browser with localStorage; production requires backend API & cron.',
  },
  {
    capability: 'ERP/CRM Connectors, RBAC & Append-Only Audit DB',
    state: 'Externally Dependent',
    detail: 'Persona switcher is UI-only; production needs SAP/Tally/Zoho ETL, OIDC RBAC & immutable audit store.',
  },
  {
    capability: '14% Margin Floor, 70/30 Split, 48h SLA & Pilot Gates',
    state: 'Proposed Policy',
    detail: 'Configurable demonstration assumptions pending Creative Newtech leadership approval.',
  },
];

export const PilotGovernanceView: React.FC<PilotGovernanceViewProps> = ({
  onStartDemoWalkthrough,
}) => {
  const [pilotMetrics, setPilotMetrics] = useState<PilotMetricsInput>(
    DEFAULT_SIMULATED_PILOT_METRICS,
  );

  const pilotEval = useMemo(
    () => evaluatePilotDecision(pilotMetrics),
    [pilotMetrics],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Interactive 6-Month Controlled Pilot Decision Dashboard (Phase 10) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Six-Month Controlled Pilot &amp; Gate Evaluator (Simulated Planning Tool)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              1,500 pilot vs. 1,500 stratified control accounts (territory/rep cluster randomization to limit contamination; DiD where parallel trends hold). Thresholds below are proposed targets requiring company approval.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartDemoWalkthrough}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <PlayCircle className="h-4 w-4" />
            Launch Guided Demo
          </button>
        </div>

        {/* Simulated Pilot Inputs + Live Gate Decision */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Simulate Observed 6-Month Pilot Metrics
              </span>
              <button
                type="button"
                onClick={() => setPilotMetrics(DEFAULT_SIMULATED_PILOT_METRICS)}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Reset
              </button>
            </div>
            <div className="mt-3 flex flex-col gap-2.5 text-xs">
              {[
                { key: 'crossSellLiftPct', label: 'Cross-Sell Lift (%)', min: -5, max: 30, step: 0.5 },
                { key: 'solutionAttachLiftPp', label: 'Solution Attach Lift (pp)', min: -2, max: 25, step: 0.5 },
                { key: 'netNewArrLiftPct', label: 'Net-New ARR Lift (%)', min: -5, max: 35, step: 0.5 },
                { key: 'repAdoptionPct', label: 'Rep Adoption (%)', min: 30, max: 100, step: 1 },
                { key: 'slaCompliancePct', label: '48h SLA Compliance (%)', min: 50, max: 100, step: 1 },
                { key: 'dataCompletenessPct', label: 'Data Completeness (%)', min: 65, max: 100, step: 0.5 },
              ].map((s) => {
                const v = pilotMetrics[s.key as keyof PilotMetricsInput] as number;
                return (
                  <div key={s.key}>
                    <div className="flex justify-between text-[11px]">
                      <span>{s.label}</span>
                      <strong className="font-mono">{v}</strong>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={v}
                      onChange={(e) =>
                        setPilotMetrics((prev) => ({
                          ...prev,
                          [s.key]: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full accent-indigo-600"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7">
            <div
              className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-xs ${
                pilotEval.decision === 'SCALE'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : pilotEval.decision === 'ITERATE'
                    ? 'border-amber-200 bg-amber-50 text-amber-950'
                    : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-extrabold">
                  {pilotEval.decision === 'SCALE' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : pilotEval.decision === 'ITERATE' ? (
                    <Compass className="h-4 w-4 text-amber-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  )}
                  Decision Gate Output: {pilotEval.decision} (Simulated)
                </div>
                <p className="mt-1 text-[11px] opacity-90">{pilotEval.summary}</p>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-2.5 py-2">Pilot Metric</th>
                    <th className="px-2.5 py-2">Proposed Target</th>
                    <th className="px-2.5 py-2 text-right">Simulated</th>
                    <th className="px-2.5 py-2 text-right">Gate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pilotEval.gates.map((g) => (
                    <tr key={g.id}>
                      <td className="px-2.5 py-2 font-medium text-slate-900">
                        {g.metric}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[11px] text-slate-600">
                        {g.proposedTarget}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono font-bold">
                        {g.observedValue}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            g.passed
                              ? 'bg-emerald-100 text-emerald-800'
                              : g.criticalFailure
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {g.passed ? 'PASS' : g.criticalFailure ? 'FAIL' : 'MISS'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Regulatory Fit (DPDP Act 2023) & Cybersecurity Architecture (Phase 11) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Regulatory Fit: India DPDP Act 2023 &amp; Data Minimization
            </h3>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-700">
            <li className="rounded-lg bg-slate-50 p-2.5">
              <strong>Corporate vs. Personal Data Separation:</strong> Account hierarchies, SKU orders, and contracts are B2B corporate records. Where individual sales contact names/emails exist in CRM feeds, DPDP Act 2023 obligations (purpose limitation, data minimization, lawful notice/consent, correction, erasure) apply.
            </li>
            <li className="rounded-lg bg-slate-50 p-2.5">
              <strong>No Proprietary PII / GST / PAN in Prototype:</strong> Zero GSTIN, PAN, Aadhaar, or real customer contact details exist in the prototype; all 15 accounts are synthetic.
            </li>
            <li className="rounded-lg bg-slate-50 p-2.5">
              <strong>Human Commercial Accountability:</strong> Decision-support only—no autonomous pricing, discounting, or contracting without explicit salesperson approval.
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Security Posture &amp; Honest Client-Side Limitations
            </h3>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-700">
            <li className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
              <strong>Client-Side Persona Switcher ≠ Server RBAC:</strong> Switching between Salesperson and Sales Head in this prototype is a demonstration UI control, NOT server-enforced authorization. Production requires OIDC/SSO, JWT claims, and API-level RBAC.
            </li>
            <li className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
              <strong>LocalStorage ≠ Enterprise Immutable Audit Log:</strong> Browser state persists in single-user localStorage for reliable offline demoing; production requires append-only database audit tables, WORM retention, and server-side policy locks.
            </li>
            <li className="rounded-lg bg-slate-50 p-2.5">
              <strong>XSS &amp; Injection Safety:</strong> React JSX escaping + strict TypeScript validation; CSV export escapes double quotes cleanly; zero eval/dangerouslySetInnerHTML or hardcoded secrets.
            </li>
          </ul>
        </div>
      </div>

      {/* Risk Register & Implemented vs Simulated Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Enterprise Risk Register
            </h3>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2 pr-2">Risk</th>
                  <th className="px-2 py-2">Sev</th>
                  <th className="px-2 py-2">Mitigation</th>
                  <th className="px-2 py-2">Residual</th>
                  <th className="py-2 pl-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RISKS.map((r) => (
                  <tr key={r.risk}>
                    <td className="py-2 pr-2 font-bold text-slate-900">{r.risk}</td>
                    <td className="px-2 py-2 text-[11px] font-semibold">{r.severity}</td>
                    <td className="px-2 py-2 text-[11px] text-slate-600">{r.mitigation}</td>
                    <td className="px-2 py-2 text-[11px]">{r.residual}</td>
                    <td className="py-2 pl-2 text-[10px] font-mono text-indigo-700">
                      {r.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            Implemented vs. Simulated Capability Matrix
          </h3>
          <div className="mt-3 flex flex-col gap-2 text-xs">
            {CAPABILITY_MATRIX.map((c) => (
              <div
                key={c.capability}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{c.capability}</span>
                  <span className="shrink-0 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    {c.state}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{c.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
