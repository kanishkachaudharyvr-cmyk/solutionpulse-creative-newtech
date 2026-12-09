import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, X } from 'lucide-react';
import {
  ACCOUNTS,
  CONTRACTS,
  CUSTOMER_INTERACTIONS,
  DEFAULT_POLICY,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SALES_REPS,
  SOLUTION_BLUEPRINTS,
} from './data/seed';
import { HISTORICAL_COHORT_RECORDS } from './data/historicalCohort';
import { validateAndNormalizeDataset } from './engine/validation';
import {
  acceptOpportunityTransition,
  calculateQuoteSummary,
  closeOpportunityTransition,
  generateDraftQuoteTransition,
  generateInitialOpportunities,
  moveOpportunityToNegotiation,
  reEvaluateOpportunitiesForPolicy,
  recordInvoiceSettlementTransition,
  simulateSlaBreachTransition,
  toggleAddOnOnOpportunity,
} from './engine/opportunityEngine';
import {
  Account,
  ActiveTab,
  AuditEvent,
  CustomerSegment,
  Opportunity,
  PersonaRole,
  PolicyConfig,
} from './types/domain';
import { LandingPage } from './components/LandingPage';
import { GlobalHeader } from './components/GlobalHeader';
import { ExecutiveCommandCenter } from './components/ExecutiveCommandCenter';
import { RepQueue } from './components/RepQueue';
import { Account360 } from './components/Account360';
import { QuoteDrawer } from './components/QuoteDrawer';
import { SalesHeadConsole } from './components/SalesHeadConsole';
import { DataLabView } from './components/DataLabView';
import { PilotGovernanceView } from './components/PilotGovernanceView';

const STORAGE_KEY = 'solutionpulse_demo_state_v2';

function buildInitialState() {
  const { cleanOrders } = validateAndNormalizeDataset(
    ACCOUNTS,
    ORDER_LINES,
    PRODUCT_CATALOG,
    DEFAULT_POLICY.maxDataStalenessDays,
  );
  const { opportunities, suppressedDuplicates, initialAuditEvents } =
    generateInitialOpportunities(
      ACCOUNTS,
      cleanOrders,
      CONTRACTS,
      SOLUTION_BLUEPRINTS,
      PRODUCT_CATALOG,
      SALES_REPS,
      DEFAULT_POLICY,
      HISTORICAL_COHORT_RECORDS,
      CUSTOMER_INTERACTIONS,
    );
  return {
    accounts: ACCOUNTS.map((a) => ({
      ...a,
      unknownFields: a.unknownFields.map((u) => ({ ...u })),
    })),
    cleanOrders,
    opportunities,
    suppressedDuplicates,
    auditEvents: initialAuditEvents,
    policy: { ...DEFAULT_POLICY },
  };
}

export function App() {
  const initial = useMemo(() => buildInitialState(), []);

  const [routeView, setRouteView] = useState<'landing' | 'app'>(() =>
    window.location.hash === '#/app' ? 'app' : 'landing',
  );
  const [persona, setPersona] = useState<PersonaRole>('Salesperson');
  const [segmentFilter, setSegmentFilter] = useState<CustomerSegment | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<ActiveTab>('executive');
  const [juryDemoActive, setJuryDemoActive] = useState<boolean>(false);

  // Hydrate persisted browser-local demo state if present
  const hydrated = useMemo(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed.opportunities) &&
          parsed.opportunities.length > 0 &&
          parsed.policy
        ) {
          return parsed as {
            accounts: Account[];
            opportunities: Opportunity[];
            suppressedDuplicates: Opportunity[];
            auditEvents: AuditEvent[];
            policy: PolicyConfig;
          };
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    return null;
  }, []);

  const [accountsState, setAccountsState] = useState<Account[]>(
    hydrated?.accounts ?? initial.accounts,
  );
  const [policy, setPolicy] = useState<PolicyConfig>(
    hydrated?.policy ?? initial.policy,
  );
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    hydrated?.opportunities ?? initial.opportunities,
  );
  const [suppressedDuplicates, setSuppressedDuplicates] = useState<Opportunity[]>(
    hydrated?.suppressedDuplicates ?? initial.suppressedDuplicates,
  );
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(
    hydrated?.auditEvents ?? initial.auditEvents,
  );

  const apexDefaultId =
    opportunities.find(
      (o) => o.accountId === 'ACC-001' && o.recommendedSku === 'ZTNA-GATEWAY-100',
    )?.id ??
    opportunities[0]?.id ??
    'OPP-001-BP-01-ZTNA';

  const [selectedOpportunityId, setSelectedOpportunityId] =
    useState<string>(apexDefaultId);
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          accounts: accountsState,
          opportunities,
          suppressedDuplicates,
          auditEvents,
          policy,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [accountsState, opportunities, suppressedDuplicates, auditEvents, policy]);

  useEffect(() => {
    const onHashChange = () => {
      setRouteView(window.location.hash === '#/app' ? 'app' : 'landing');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToApp = (tab: ActiveTab = 'cockpit', role: PersonaRole = 'Salesperson') => {
    setActiveTab(tab);
    setPersona(role);
    setRouteView('app');
    window.location.hash = '#/app';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLanding = () => {
    setRouteView('landing');
    window.location.hash = '#/';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const accountMap = useMemo(
    () => new Map(accountsState.map((a) => [a.id, a])),
    [accountsState],
  );
  const repMap = useMemo(
    () => new Map(SALES_REPS.map((r) => [r.id, r])),
    [],
  );
  const blueprintMap = useMemo(
    () => new Map(SOLUTION_BLUEPRINTS.map((b) => [b.id, b])),
    [],
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3800);
  };

  const filteredOpportunities = useMemo(() => {
    if (segmentFilter === 'ALL') return opportunities;
    return opportunities.filter(
      (o) => accountMap.get(o.accountId)?.segment === segmentFilter,
    );
  }, [opportunities, segmentFilter, accountMap]);

  const selectedOpportunity = useMemo(() => {
    const direct = filteredOpportunities.find(
      (o) => o.id === selectedOpportunityId,
    );
    return direct ?? filteredOpportunities[0] ?? opportunities[0];
  }, [filteredOpportunities, selectedOpportunityId, opportunities]);

  const selectedAccount =
    accountMap.get(selectedOpportunity.accountId) ?? accountsState[0];

  const kpis = useMemo(() => {
    const eligible = filteredOpportunities.filter(
      (o) =>
        o.status !== 'BLOCKED_GUARDRAIL' &&
        o.status !== 'INSUFFICIENT_DATA' &&
        o.status !== 'SUPPRESSED_DUPLICATE',
    );
    let oneTime = 0;
    let arr = 0;
    let realized = 0;
    let cost = 0;
    let quotedCount = 0;
    let slaBreachCount = 0;

    for (const opp of eligible) {
      const q = calculateQuoteSummary(opp, PRODUCT_CATALOG, policy);
      oneTime += q.oneTimeRevenueInr;
      arr += q.recurringArrInr;
      realized += opp.realizedOneTimeInr + opp.realizedArrInr;
      cost += q.totalCostInr;
      if (
        opp.status === 'QUOTED' ||
        opp.status === 'NEGOTIATION' ||
        opp.status === 'WON'
      ) {
        quotedCount += 1;
      }
      if (opp.slaBreached) slaBreachCount += 1;
    }

    const totalRev = oneTime + arr;
    const blendedMarginPct =
      totalRev > 0 ? ((totalRev - cost) / totalRev) * 100 : 0;

    return {
      activePipelineOneTimeInr: oneTime,
      recurringArrInr: arr,
      realizedTotalInr: realized,
      blendedMarginPct,
      quotedCount,
      slaBreachCount,
      eligibleCount: eligible.length,
    };
  }, [filteredOpportunities, policy]);

  const handleSelectAccount = (accountId: string) => {
    const match = opportunities.find((o) => o.accountId === accountId);
    if (match) {
      const acc = accountMap.get(accountId);
      if (segmentFilter !== 'ALL' && acc && acc.segment !== segmentFilter) {
        setSegmentFilter('ALL');
      }
      setSelectedOpportunityId(match.id);
    } else {
      showToast(
        `No open gap opportunity mapped for ${accountMap.get(accountId)?.name ?? accountId} (check UNKNOWN_DATA isolation).`,
      );
    }
  };

  const handleToggleAddOn = (opportunityId: string, sku: string) => {
    setOpportunities((prev) =>
      prev.map((opp) => {
        if (opp.id !== opportunityId) return opp;
        const acc = accountMap.get(opp.accountId);
        if (!acc) return opp;
        const { updated, event } = toggleAddOnOnOpportunity(
          opp,
          sku,
          acc,
          initial.cleanOrders,
          CONTRACTS,
          PRODUCT_CATALOG,
          policy,
          CUSTOMER_INTERACTIONS,
        );
        setAuditEvents((ev) => [event, ...ev]);
        return updated;
      }),
    );
  };

  const handleAcceptOpportunity = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    const lead = repMap.get(target.leadOwnerId);
    const collab = repMap.get(target.collaboratorId);
    try {
      const { updated, event } = acceptOpportunityTransition(
        target,
        acc?.name ?? target.accountId,
        lead?.name ?? target.leadOwnerId,
        collab?.name ?? target.collaboratorId,
        policy,
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [event, ...prev]);
      showToast(
        `Accepted ${target.id} — routed to ${lead?.name} (${policy.leadSplitPct}%) + ${collab?.name} (${policy.collaboratorSplitPct}%).`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to accept opportunity.');
    }
  };

  const handleGenerateQuote = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    const lead = repMap.get(target.leadOwnerId);
    try {
      const { updated, event } = generateDraftQuoteTransition(
        target,
        acc?.name ?? target.accountId,
        lead?.name ?? 'Salesperson',
        PRODUCT_CATALOG,
        policy,
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [event, ...prev]);
      showToast(`Draft Quote generated for ${acc?.name}. Status updated to QUOTED.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Margin guardrail blocked quote.');
    }
  };

  const handleMoveToNegotiation = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    const lead = repMap.get(target.leadOwnerId);
    try {
      const { updated, event } = moveOpportunityToNegotiation(
        target,
        acc?.name ?? target.accountId,
        lead?.name ?? 'Salesperson',
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [event, ...prev]);
      showToast(`${target.id} moved to NEGOTIATION.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid transition.');
    }
  };

  const handleCloseOpportunity = (
    opportunityId: string,
    outcome: 'WON' | 'LOST' | 'DISMISSED',
    reason?: string,
  ) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    const lead = repMap.get(target.leadOwnerId);
    try {
      const { updated, event } = closeOpportunityTransition(
        target,
        outcome,
        acc?.name ?? target.accountId,
        lead?.name ?? 'Salesperson',
        reason,
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [event, ...prev]);
      showToast(
        outcome === 'WON'
          ? `${target.id} marked Closed-WON. Record ERP invoice settlement to realize revenue.`
          : `${target.id} marked ${outcome}.`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid closure transition.');
    }
  };

  const handleRecordInvoice = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    const q = calculateQuoteSummary(target, PRODUCT_CATALOG, policy);
    try {
      const { updated, event } = recordInvoiceSettlementTransition(
        target,
        {
          invoiceId: `INV-2026-${Math.floor(1000 + Math.random() * 8999)}`,
          opportunityId: target.id,
          accountId: target.accountId,
          issuedAt: new Date().toISOString(),
          oneTimeRealizedInr: target.quotedOneTimeInr ?? q.oneTimeRevenueInr,
          arrRealizedInr: target.quotedArrInr ?? q.recurringArrInr,
          realizedGrossMarginPct: Number(q.blendedMarginPct.toFixed(1)),
        },
        acc?.name ?? target.accountId,
        'Finance / ERP Sync',
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [event, ...prev]);
      showToast(`Invoice settled on ${target.id} — Realized Revenue updated.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to settle invoice.');
    }
  };

  const handleVerifyUnknownField = (accountId: string, field: string) => {
    setAccountsState((prev) =>
      prev.map((acc) => {
        if (acc.id !== accountId) return acc;
        return {
          ...acc,
          dataCompletenessPct: Math.min(100, acc.dataCompletenessPct + 12),
          unknownFields: acc.unknownFields.map((uf) =>
            uf.field === field ? { ...uf, verified: true } : uf,
          ),
        };
      }),
    );
    const ev: AuditEvent = {
      id: `EVT-VER-${Date.now()}`,
      timestamp: new Date().toISOString(),
      opportunityId: 'DATA-QUALITY',
      accountId,
      actor: 'Salesperson',
      actorRole: 'Salesperson',
      eventType: 'DATA_VERIFIED',
      summary: `Rep manually verified unknown field "${field}" on ${accountMap.get(accountId)?.name ?? accountId}.`,
    };
    setAuditEvents((prev) => [ev, ...prev]);
    showToast(`Verified "${field}" — UNKNOWN_DATA protection cleared.`);
  };

  const handlePromoteDeferred = (opportunityId: string) => {
    setOpportunities((prev) =>
      prev.map((o) =>
        o.id === opportunityId && o.status === 'DEFERRED_CAPACITY'
          ? { ...o, status: 'ASSIGNED', updatedAt: new Date().toISOString() }
          : o,
      ),
    );
    showToast(`Promoted ${opportunityId} from Deferred Backlog into active queue.`);
  };

  const handleSimulateSlaBreach = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
    try {
      const { updated, events } = simulateSlaBreachTransition(
        target,
        acc?.name ?? target.accountId,
        SALES_REPS,
        policy,
      );
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? updated : o)),
      );
      setAuditEvents((prev) => [...events.reverse(), ...prev]);
      const newOwner = repMap.get(updated.leadOwnerId);
      showToast(
        `${policy.slaHoursLimit}h SLA Breach simulated on ${target.id}: reassigned to ${newOwner?.name}.`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to breach.');
    }
  };

  const handleUpdatePolicy = (patch: Partial<PolicyConfig>) => {
    const nextPolicy = { ...policy, ...patch };
    setPolicy(nextPolicy);
    setOpportunities((prev) =>
      reEvaluateOpportunitiesForPolicy(
        prev,
        accountsState,
        initial.cleanOrders,
        CONTRACTS,
        PRODUCT_CATALOG,
        nextPolicy,
        CUSTOMER_INTERACTIONS,
      ),
    );
    const ev: AuditEvent = {
      id: `EVT-${Date.now()}`,
      timestamp: new Date().toISOString(),
      opportunityId: 'POLICY-GLOBAL',
      accountId: 'ALL',
      actor: 'Sales Head',
      actorRole: 'Sales Head',
      eventType: 'POLICY_UPDATED',
      summary: `Updated governance policy: Margin Floor ${nextPolicy.marginFloorPct}%, Credit Split ${nextPolicy.leadSplitPct}/${nextPolicy.collaboratorSplitPct}, SLA ${nextPolicy.slaHoursLimit}h.`,
    };
    setAuditEvents((prev) => [ev, ...prev]);
  };

  const handleResetDemo = () => {
    const fresh = buildInitialState();
    window.localStorage.removeItem(STORAGE_KEY);
    setAccountsState(fresh.accounts);
    setPolicy(fresh.policy);
    setOpportunities(fresh.opportunities);
    setSuppressedDuplicates(fresh.suppressedDuplicates);
    setAuditEvents(fresh.auditEvents);
    setSegmentFilter('ALL');
    setPersona('Salesperson');
    setActiveTab('executive');
    const freshApex =
      fresh.opportunities.find(
        (o) => o.accountId === 'ACC-001' && o.recommendedSku === 'ZTNA-GATEWAY-100',
      )?.id ?? fresh.opportunities[0]?.id;
    if (freshApex) setSelectedOpportunityId(freshApex);
    setQuoteDrawerOpen(false);
    showToast('Prototype state reset to deterministic baseline.');
  };

  const handleStartJuryDemo = () => {
    setJuryDemoActive(true);
    setSegmentFilter('ALL');
    navigateToApp('cockpit', 'Salesperson');
    const apex = opportunities.find(
      (o) => o.accountId === 'ACC-001' && o.recommendedSku === 'ZTNA-GATEWAY-100',
    );
    if (apex) setSelectedOpportunityId(apex.id);
    showToast('Jury Demo Mode active — follow the 5-step guided strip above.');
  };

  if (routeView === 'landing') {
    return (
      <LandingPage
        onLaunchPlatform={() => navigateToApp('executive', 'Salesperson')}
        onStartJuryDemo={handleStartJuryDemo}
        onOpenLabTab={() => navigateToApp('data-lab', 'Salesperson')}
        onOpenPilotTab={() => navigateToApp('pilot', 'Salesperson')}
      />
    );
  }

  return (
    <div className="bento-canvas-bg min-h-screen text-white">
      <GlobalHeader
        persona={persona}
        onPersonaChange={(role) => {
          setPersona(role);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        segmentFilter={segmentFilter}
        onSegmentChange={setSegmentFilter}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onReturnToLanding={navigateToLanding}
        onStartJuryDemo={handleStartJuryDemo}
        juryDemoActive={juryDemoActive}
        kpis={kpis}
        policy={policy}
        onResetDemo={handleResetDemo}
      />

      {/* Guided Jury Demo Strip (Phase 14) */}
      {juryDemoActive && (
        <div className="border-b border-[#ccf381]/30 bg-[#121212] px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#ccf381] px-2.5 py-0.5 font-bold text-black">
                JURY DEMO PATH
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('cockpit');
                  setPersona('Salesperson');
                  const apex = opportunities.find(
                    (o) => o.accountId === 'ACC-001' && o.recommendedSku === 'ZTNA-GATEWAY-100',
                  );
                  if (apex) setSelectedOpportunityId(apex.id);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#1a1a1a] px-3 py-1 font-semibold text-white transition hover:border-[#ccf381]"
              >
                1. Apex Infra 360 <ChevronRight className="h-3 w-3 text-[#ccf381]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('cockpit');
                  setPersona('Salesperson');
                  setQuoteDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#1a1a1a] px-3 py-1 font-semibold text-white transition hover:border-[#ccf381]"
              >
                2. Quote &amp; Invoice Lifecycle <ChevronRight className="h-3 w-3 text-[#ccf381]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuoteDrawerOpen(false);
                  setActiveTab('cockpit');
                  setPersona('Sales Head');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#1a1a1a] px-3 py-1 font-semibold text-white transition hover:border-[#ccf381]"
              >
                3. Sales Head 48h Breach <ChevronRight className="h-3 w-3 text-[#ccf381]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuoteDrawerOpen(false);
                  setActiveTab('data-lab');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#1a1a1a] px-3 py-1 font-semibold text-white transition hover:border-[#ccf381]"
              >
                4. Rejection Lab &amp; 12k Benchmarks <ChevronRight className="h-3 w-3 text-[#ccf381]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuoteDrawerOpen(false);
                  setActiveTab('pilot');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#1a1a1a] px-3 py-1 font-semibold text-white transition hover:border-[#ccf381]"
              >
                5. Pilot Gates &amp; DPDP <CheckCircle2 className="h-3 w-3 text-[#ccf381]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setJuryDemoActive(false)}
              aria-label="Hide jury demo strip"
              className="rounded-full p-1 text-[#a1a1aa] hover:bg-[#262626] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Toast notification */}
      {toastMessage && (
        <div className="fixed bottom-4 left-4 z-50 max-w-md rounded-2xl border border-[#ccf381]/40 bg-[#121212] px-4 py-3 text-xs font-medium text-[#ccf381] shadow-2xl sm:left-auto sm:right-4">
          {toastMessage}
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {activeTab === 'executive' && (
          <ExecutiveCommandCenter
            accounts={accountsState}
            opportunities={filteredOpportunities}
            suppressedDuplicates={suppressedDuplicates}
            orderLines={initial.cleanOrders}
            contracts={CONTRACTS}
            blueprints={SOLUTION_BLUEPRINTS}
            catalog={PRODUCT_CATALOG}
            reps={SALES_REPS}
            policy={policy}
            onGoToSalesperson={(oppId) => {
              if (oppId) setSelectedOpportunityId(oppId);
              setPersona('Salesperson');
              setActiveTab('cockpit');
            }}
            onGoToSalesHead={() => {
              setPersona('Sales Head');
              setActiveTab('cockpit');
            }}
            onGoToRejectionLab={() => setActiveTab('data-lab')}
            onGoToPilot={() => setActiveTab('pilot')}
            onStartJuryDemo={handleStartJuryDemo}
          />
        )}

        {activeTab === 'cockpit' && (
          <>
            {persona === 'Salesperson' ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-4 xl:col-span-4">
                  <RepQueue
                    opportunities={filteredOpportunities}
                    suppressedDuplicates={suppressedDuplicates}
                    selectedOpportunityId={selectedOpportunity.id}
                    onSelectOpportunity={(id) => setSelectedOpportunityId(id)}
                    onAcceptOpportunity={handleAcceptOpportunity}
                    onPromoteDeferred={handlePromoteDeferred}
                    accounts={accountsState}
                    catalog={PRODUCT_CATALOG}
                    blueprints={SOLUTION_BLUEPRINTS}
                    reps={SALES_REPS}
                    policy={policy}
                  />
                </div>
                <div className="lg:col-span-8 xl:col-span-8">
                  <Account360
                    account={selectedAccount}
                    allAccounts={accountsState}
                    selectedOpportunity={selectedOpportunity}
                    orderLines={initial.cleanOrders}
                    contracts={CONTRACTS}
                    interactions={CUSTOMER_INTERACTIONS}
                    blueprints={SOLUTION_BLUEPRINTS}
                    catalog={PRODUCT_CATALOG}
                    reps={SALES_REPS}
                    policy={policy}
                    onSelectAccount={handleSelectAccount}
                    onToggleAddOn={handleToggleAddOn}
                    onAcceptOpportunity={handleAcceptOpportunity}
                    onOpenQuoteDrawer={() => setQuoteDrawerOpen(true)}
                    onMoveToNegotiation={handleMoveToNegotiation}
                    onCloseOpportunity={handleCloseOpportunity}
                    onRecordInvoice={handleRecordInvoice}
                    onVerifyUnknownField={handleVerifyUnknownField}
                  />
                </div>
              </div>
            ) : (
              <SalesHeadConsole
                opportunities={filteredOpportunities}
                suppressedDuplicates={suppressedDuplicates}
                accounts={accountsState}
                catalog={PRODUCT_CATALOG}
                blueprints={SOLUTION_BLUEPRINTS}
                reps={SALES_REPS}
                policy={policy}
                auditEvents={auditEvents}
                onUpdatePolicy={handleUpdatePolicy}
                onSimulateSlaBreach={handleSimulateSlaBreach}
                onSelectOpportunityAndSwitchToRep={(id) => {
                  setSelectedOpportunityId(id);
                  setPersona('Salesperson');
                }}
              />
            )}
          </>
        )}

        {activeTab === 'data-lab' && (
          <DataLabView
            accounts={accountsState}
            orderLines={ORDER_LINES}
            contracts={CONTRACTS}
            catalog={PRODUCT_CATALOG}
            blueprints={SOLUTION_BLUEPRINTS}
            reps={SALES_REPS}
            historicalRecords={HISTORICAL_COHORT_RECORDS}
            interactions={CUSTOMER_INTERACTIONS}
            opportunities={opportunities}
            suppressedDuplicates={suppressedDuplicates}
            policy={policy}
          />
        )}

        {activeTab === 'pilot' && (
          <PilotGovernanceView onStartDemoWalkthrough={handleStartJuryDemo} />
        )}
      </main>

      <QuoteDrawer
        isOpen={quoteDrawerOpen}
        onClose={() => setQuoteDrawerOpen(false)}
        opportunity={selectedOpportunity}
        account={selectedAccount}
        blueprint={blueprintMap.get(selectedOpportunity.blueprintId)}
        catalog={PRODUCT_CATALOG}
        reps={SALES_REPS}
        policy={policy}
        onToggleAddOn={handleToggleAddOn}
        onGenerateQuote={handleGenerateQuote}
      />
    </div>
  );
}

export default App;
