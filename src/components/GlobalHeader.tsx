import React from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Database,
  FlaskConical,
  Gauge,
  PlayCircle,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  CustomerSegment,
  PersonaRole,
  PolicyConfig,
} from '../types/domain';
import { formatInrCompact, formatPct } from '../engine/formatters';

interface GlobalHeaderProps {
  persona: PersonaRole;
  onPersonaChange: (role: PersonaRole) => void;
  segmentFilter: CustomerSegment | 'ALL';
  onSegmentChange: (seg: CustomerSegment | 'ALL') => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onReturnToLanding: () => void;
  onStartJuryDemo: () => void;
  juryDemoActive: boolean;
  kpis: {
    activePipelineOneTimeInr: number;
    recurringArrInr: number;
    realizedTotalInr: number;
    blendedMarginPct: number;
    quotedCount: number;
    slaBreachCount: number;
    eligibleCount: number;
  };
  policy: PolicyConfig;
  onResetDemo: () => void;
}

const SEGMENTS: Array<CustomerSegment | 'ALL'> = [
  'ALL',
  'System Integrator',
  'Enterprise',
  'Reseller',
  'Sub-Distributor',
];

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  persona,
  onPersonaChange,
  segmentFilter,
  onSegmentChange,
  activeTab,
  onTabChange,
  onReturnToLanding,
  onStartJuryDemo,
  juryDemoActive,
  kpis,
  policy,
  onResetDemo,
}) => {
  return (
    <header className="z-30 border-b border-slate-200 bg-white/95 backdrop-blur md:sticky md:top-0">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReturnToLanding}
              title="Return to Executive Overview"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-400 shadow-sm transition hover:bg-slate-800"
            >
              <Activity className="h-5 w-5" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onReturnToLanding}
                  className="text-base font-bold tracking-tight text-slate-900 hover:text-indigo-700 sm:text-lg"
                >
                  SolutionPulse
                </button>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Creative Newtech × IITB PS-1
                </span>
                <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 md:inline-block">
                  Synthetic Demo · Local Persistence
                </span>
              </div>
              <p className="text-xs text-slate-500">
                B2B Wallet-Share &amp; Explainable Solution-Selling Decision Cockpit
              </p>
            </div>
          </div>

          {/* Primary Navigation Pills */}
          <nav
            className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
            aria-label="Primary application views"
          >
            <button
              type="button"
              onClick={() => onTabChange('executive')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'executive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              Command Center
            </button>
            <button
              type="button"
              onClick={() => onTabChange('cockpit')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'cockpit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Cockpit
            </button>
            <button
              type="button"
              onClick={() => onTabChange('data-lab')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'data-lab'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Intelligence Lab
            </button>
            <button
              type="button"
              onClick={() => onTabChange('pilot')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'pilot'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Pilot &amp; Governance
            </button>
          </nav>

          {/* Persona Switcher + Segment Filter + Jury Demo + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Persona switcher"
            >
              <button
                type="button"
                onClick={() => {
                  onPersonaChange('Salesperson');
                  onTabChange('cockpit');
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  persona === 'Salesperson' && activeTab === 'cockpit'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Salesperson
              </button>
              <button
                type="button"
                onClick={() => {
                  onPersonaChange('Sales Head');
                  onTabChange('cockpit');
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  persona === 'Sales Head' && activeTab === 'cockpit'
                    ? 'bg-slate-900 text-amber-300 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Sales Head
              </button>
            </div>

            <select
              aria-label="Filter by customer segment"
              value={segmentFilter}
              onChange={(e) =>
                onSegmentChange(e.target.value as CustomerSegment | 'ALL')
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            >
              {SEGMENTS.map((seg) => (
                <option key={seg} value={seg}>
                  {seg === 'ALL' ? 'All Segments (4)' : seg}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onStartJuryDemo}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                juryDemoActive
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Jury Demo
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              title="Reset prototype state to initial demo baseline"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Bottom KPI Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                Forecast One-Time
              </div>
              <div className="text-sm font-bold text-slate-900">
                {formatInrCompact(kpis.activePipelineOneTimeInr)}
              </div>
            </div>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
            <div>
              <div className="text-[11px] font-medium text-emerald-700">
                Forecast ARR / AMC
              </div>
              <div className="text-sm font-bold text-emerald-900">
                {formatInrCompact(kpis.recurringArrInr)}
              </div>
            </div>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50/50 px-3 py-2">
            <div>
              <div className="text-[11px] font-medium text-indigo-700">
                Invoice-Realized
              </div>
              <div className="text-sm font-bold text-indigo-950">
                {formatInrCompact(kpis.realizedTotalInr)}
              </div>
            </div>
            <Database className="h-4 w-4 text-indigo-600" />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                Margin (Floor {policy.marginFloorPct}%)
              </div>
              <div
                className={`text-sm font-bold ${
                  kpis.blendedMarginPct >= policy.marginFloorPct
                    ? 'text-slate-900'
                    : 'text-rose-600'
                }`}
              >
                {formatPct(kpis.blendedMarginPct)}
              </div>
            </div>
            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
              {policy.leadSplitPct}/{policy.collaboratorSplitPct}
            </span>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 sm:col-span-1">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                Quoted / SLA ({policy.slaHoursLimit}h)
              </div>
              <div className="text-sm font-bold text-slate-900">
                {kpis.quotedCount} Quoted ·{' '}
                <span
                  className={
                    kpis.slaBreachCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }
                >
                  {kpis.slaBreachCount} Breach
                </span>
              </div>
            </div>
            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
              {kpis.eligibleCount}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
