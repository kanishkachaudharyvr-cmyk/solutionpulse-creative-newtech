import React from 'react';
import {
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
    <header className="z-30 border-b border-[#262626] bg-[#050505]/90 backdrop-blur-md md:sticky md:top-0">
      <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo matching project(2).zip */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReturnToLanding}
              title="Return to Landing Page"
              className="flex items-center gap-2.5 text-left transition hover:opacity-90"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ccf381"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6 shrink-0"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <path d="M9 3v18" />
                <path d="M15 9h-6" />
              </svg>
              <div>
                <div className="font-display flex items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl">
                  <span>
                    Solution<span className="text-[#ccf381]">Pulse</span>
                  </span>
                  <span className="hidden rounded-full border border-[#ccf381]/30 bg-[#ccf381]/10 px-2 py-0.5 text-[10px] font-bold text-[#ccf381] sm:inline-block">
                    CNL × IITB
                  </span>
                </div>
                <p className="text-[11px] text-[#a1a1aa]">
                  Synthetic Demo · Local Persistence
                </p>
              </div>
            </button>
          </div>

          {/* Floating Bento Pill Navigation matching project(2).zip */}
          <nav
            className="flex flex-wrap items-center gap-1 rounded-full border border-[#262626] bg-[#121212] p-1"
            aria-label="Primary application views"
          >
            {[
              { id: 'executive', label: 'Command Center', icon: Gauge },
              { id: 'cockpit', label: 'Cockpit', icon: Briefcase },
              { id: 'data-lab', label: 'Intelligence Lab', icon: FlaskConical },
              { id: 'pilot', label: 'Pilot & Governance', icon: BarChart3 },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id as ActiveTab)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-black shadow-sm'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Persona Pill Switcher + Segment Filter + Jury Demo + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center rounded-full border border-[#262626] bg-[#121212] p-0.5"
              role="group"
              aria-label="Persona switcher"
            >
              <button
                type="button"
                onClick={() => {
                  onPersonaChange('Salesperson');
                  onTabChange('cockpit');
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  persona === 'Salesperson' && activeTab === 'cockpit'
                    ? 'bg-[#ccf381] text-black'
                    : 'text-[#a1a1aa] hover:text-white'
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
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  persona === 'Sales Head' && activeTab === 'cockpit'
                    ? 'bg-gradient-to-r from-[#FF6B35] to-[#F7931E] text-black'
                    : 'text-[#a1a1aa] hover:text-white'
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
              className="rounded-full border border-[#262626] bg-[#121212] px-3 py-1.5 text-xs font-medium text-white focus:border-[#ccf381] focus:outline-none"
            >
              {SEGMENTS.map((seg) => (
                <option key={seg} value={seg} className="bg-[#121212] text-white">
                  {seg === 'ALL' ? 'All Segments (4)' : seg}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onStartJuryDemo}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition hover:scale-105 ${
                juryDemoActive
                  ? 'bg-[#ccf381] text-black'
                  : 'border border-[#ccf381]/40 bg-[#ccf381]/10 text-[#ccf381] hover:bg-[#ccf381] hover:text-black'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Jury Demo
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              title="Reset prototype state to initial demo baseline"
              className="rounded-full border border-[#262626] bg-[#121212] px-3 py-1.5 text-xs font-semibold text-[#a1a1aa] transition hover:border-[#404040] hover:text-white"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Bottom Bento KPI Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#121212] px-3.5 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Forecast One-Time
              </div>
              <div className="font-display text-sm font-bold text-white sm:text-base">
                {formatInrCompact(kpis.activePipelineOneTimeInr)}
              </div>
            </div>
            <TrendingUp className="h-4 w-4 text-[#7928ca]" />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#121212] px-3.5 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-[#ccf381]">
                Forecast ARR / AMC
              </div>
              <div className="font-display text-sm font-bold text-[#ccf381] sm:text-base">
                {formatInrCompact(kpis.recurringArrInr)}
              </div>
            </div>
            <ShieldCheck className="h-4 w-4 text-[#ccf381]" />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#121212] px-3.5 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Invoice-Realized
              </div>
              <div className="font-display text-sm font-bold text-white sm:text-base">
                {formatInrCompact(kpis.realizedTotalInr)}
              </div>
            </div>
            <Database className="h-4 w-4 text-[#FF6B35]" />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#121212] px-3.5 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Margin (Floor {policy.marginFloorPct}%)
              </div>
              <div
                className={`font-display text-sm font-bold sm:text-base ${
                  kpis.blendedMarginPct >= policy.marginFloorPct
                    ? 'text-white'
                    : 'text-rose-400'
                }`}
              >
                {formatPct(kpis.blendedMarginPct)}
              </div>
            </div>
            <span className="rounded-full bg-[#262626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
              {policy.leadSplitPct}/{policy.collaboratorSplitPct}
            </span>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-[#262626] bg-[#121212] px-3.5 py-2.5 sm:col-span-1">
            <div>
              <div className="text-[11px] font-medium text-[#a1a1aa]">
                Quoted / SLA ({policy.slaHoursLimit}h)
              </div>
              <div className="font-display text-sm font-bold text-white">
                {kpis.quotedCount} Quoted ·{' '}
                <span
                  className={
                    kpis.slaBreachCount > 0 ? 'text-rose-400' : 'text-[#ccf381]'
                  }
                >
                  {kpis.slaBreachCount} Breach
                </span>
              </div>
            </div>
            <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-black">
              {kpis.eligibleCount}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
