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
      {/* Interactive 6-Month Controlled Pilot Decision Dashboard */}
      <div className="rounded-[28px] border border-[#262626] bg-gradient-to-b from-[#1a1a1a] to-[#121212] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#ccf381]" />
              <h2 className="font-display text-base font-bold text-white">
                Six-Month Controlled Pilot &amp; Gate Evaluator (Simulated Planning Tool)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#a1a1aa]">
              1,500 pilot vs. 1,500 stratified control accounts (territory/rep cluster randomization; DiD where parallel trends hold). Thresholds below are proposed targets requiring company approval.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartDemoWalkthrough}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ccf381] px-4 py-2 text-xs font-bold text-black transition hover:scale-105"
          >
            <PlayCircle className="h-4 w-4" />
            Launch Guided Demo
          </button>
        </div>

        {/* Simulated Pilot Inputs + Live Gate Decision */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                Simulate Observed 6-Month Pilot Metrics
              </span>
              <button
                type="button"
                onClick={() => setPilotMetrics(DEFAULT_SIMULATED_PILOT_METRICS)}
                className="text-[11px] font-semibold text-[#ccf381] hover:underline"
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
                      <span className="text-[#a1a1aa]">{s.label}</span>
                      <strong className="font-mono text-[#ccf381]">{v}</strong>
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
                      className="mt-1 w-full accent-[#ccf381]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-7">
            <div
              className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                pilotEval.decision === 'SCALE'
                  ? 'border-[#ccf381]/40 bg-[#ccf381]/10 text-[#ccf381]'
                  : pilotEval.decision === 'ITERATE'
                    ? 'border-[#FF6B35]/40 bg-[#FF6B35]/15 text-orange-200'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-bold">
                  {pilotEval.decision === 'SCALE' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#ccf381]" />
                  ) : pilotEval.decision === 'ITERATE' ? (
                    <Compass className="h-4 w-4 text-[#FF6B35]" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                  )}
                  Decision Gate Output: {pilotEval.decision} (Simulated)
                </div>
                <p className="mt-1 text-[11px] text-white/80">{pilotEval.summary}</p>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-xl border border-[#262626]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262626] bg-[#1a1a1a] text-[10px] font-semibold text-[#a1a1aa] uppercase">
                  <tr>
                    <th className="px-2.5 py-2">Pilot Metric</th>
                    <th className="px-2.5 py-2">Proposed Target</th>
                    <th className="px-2.5 py-2 text-right">Simulated</th>
                    <th className="px-2.5 py-2 text-right">Gate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {pilotEval.gates.map((g) => (
                    <tr key={g.id}>
                      <td className="px-2.5 py-2 font-medium text-white">
                        {g.metric}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[11px] text-[#a1a1aa]">
                        {g.proposedTarget}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono font-bold text-white">
                        {g.observedValue}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            g.passed
                              ? 'bg-[#ccf381] text-black'
                              : g.criticalFailure
                                ? 'bg-rose-500 text-white'
                                : 'bg-[#FF6B35] text-black'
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

      {/* Regulatory Fit & Security Posture */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#ccf381]" />
            <h3 className="font-display text-sm font-bold text-white">
              Regulatory Fit: India DPDP Act 2023 &amp; Data Minimization
            </h3>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-white/80">
            <li className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
              <strong className="text-white">Corporate vs. Personal Data Separation:</strong> Account hierarchies, SKU orders, and contracts are B2B corporate records. Where individual sales contact names/emails exist in CRM feeds, DPDP Act 2023 obligations (purpose limitation, minimization, lawful notice/consent, correction, erasure) apply.
            </li>
            <li className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
              <strong className="text-white">No Proprietary PII / GST / PAN in Prototype:</strong> Zero GSTIN, PAN, Aadhaar, or real customer contact details exist in the prototype; all 15 accounts are synthetic.
            </li>
            <li className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
              <strong className="text-white">Human Commercial Accountability:</strong> Decision-support only—no autonomous pricing, discounting, or contracting without explicit salesperson approval.
            </li>
          </ul>
        </div>

        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#FF6B35]" />
            <h3 className="font-display text-sm font-bold text-white">
              Security Posture &amp; Honest Client-Side Limitations
            </h3>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-white/80">
            <li className="rounded-2xl border border-[#FF6B35]/30 bg-[#FF6B35]/10 p-3">
              <strong className="text-[#FF6B35]">Client-Side Persona Switcher ≠ Server RBAC:</strong> Switching between Salesperson and Sales Head in this prototype is a demonstration UI control, NOT server-enforced authorization. Production requires OIDC/SSO, JWT claims, and API-level RBAC.
            </li>
            <li className="rounded-2xl border border-[#FF6B35]/30 bg-[#FF6B35]/10 p-3">
              <strong className="text-[#FF6B35]">LocalStorage ≠ Enterprise Immutable Audit Log:</strong> Browser state persists in single-user localStorage for offline demoing; production requires append-only database audit tables, WORM retention, and server-side policy locks.
            </li>
            <li className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3">
              <strong className="text-white">XSS &amp; Injection Safety:</strong> React JSX escaping + strict TypeScript validation; CSV export escapes double quotes cleanly; zero eval/dangerouslySetInnerHTML or committed secrets.
            </li>
          </ul>
        </div>
      </div>

      {/* Risk Register & Capability Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#ccf381]" />
            <h3 className="font-display text-sm font-bold text-white">
              Enterprise Risk Register
            </h3>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#262626] text-[11px] font-semibold text-[#a1a1aa]">
                <tr>
                  <th className="py-2 pr-2">Risk</th>
                  <th className="px-2 py-2">Sev</th>
                  <th className="px-2 py-2">Mitigation</th>
                  <th className="px-2 py-2">Residual</th>
                  <th className="py-2 pl-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {RISKS.map((r) => (
                  <tr key={r.risk}>
                    <td className="py-2.5 pr-2 font-bold text-white">{r.risk}</td>
                    <td className="px-2 py-2.5 text-[11px] font-semibold text-[#FF6B35]">{r.severity}</td>
                    <td className="px-2 py-2.5 text-[11px] text-[#a1a1aa]">{r.mitigation}</td>
                    <td className="px-2 py-2.5 text-[11px] text-white/80">{r.residual}</td>
                    <td className="py-2.5 pl-2 font-mono text-[10px] text-[#ccf381]">
                      {r.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-[28px] border border-[#262626] bg-[#121212] p-5 sm:p-6 lg:col-span-5">
          <h3 className="font-display text-sm font-bold text-white">
            Implemented vs. Simulated Capability Matrix
          </h3>
          <div className="mt-3 flex flex-col gap-2.5 text-xs">
            {CAPABILITY_MATRIX.map((c) => (
              <div
                key={c.capability}
                className="rounded-2xl border border-[#262626] bg-[#0a0a0a] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{c.capability}</span>
                  <span className="shrink-0 rounded-full bg-[#ccf381] px-2.5 py-0.5 text-[10px] font-bold text-black">
                    {c.state}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#a1a1aa]">{c.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
