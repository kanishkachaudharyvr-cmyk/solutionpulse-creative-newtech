import { useMemo, useState } from 'react';
import {
  ACCOUNTS,
  CONTRACTS,
  DEFAULT_POLICY,
  INITIAL_AUDIT_EVENTS,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SALES_REPS,
  SOLUTION_BLUEPRINTS,
} from './data/seed';
import {
  acceptOpportunityTransition,
  calculateQuoteSummary,
  generateDraftQuoteTransition,
  generateInitialOpportunities,
  reEvaluateOpportunitiesForPolicy,
  simulateSlaBreachTransition,
  toggleAddOnOnOpportunity,
} from './engine/opportunityEngine';
import {
  ActiveTab,
  AuditEvent,
  CustomerSegment,
  Opportunity,
  PersonaRole,
  PolicyConfig,
} from './types/domain';
import { GlobalHeader } from './components/GlobalHeader';
import { RepQueue } from './components/RepQueue';
import { Account360 } from './components/Account360';
import { QuoteDrawer } from './components/QuoteDrawer';
import { SalesHeadConsole } from './components/SalesHeadConsole';
import { DataLabView } from './components/DataLabView';
import { PilotGovernanceView } from './components/PilotGovernanceView';

function buildInitialState() {
  const { opportunities, suppressedDuplicates } = generateInitialOpportunities(
    ACCOUNTS,
    ORDER_LINES,
    CONTRACTS,
    SOLUTION_BLUEPRINTS,
    PRODUCT_CATALOG,
    SALES_REPS,
    DEFAULT_POLICY,
  );
  return {
    opportunities,
    suppressedDuplicates,
    auditEvents: [...INITIAL_AUDIT_EVENTS],
    policy: { ...DEFAULT_POLICY },
  };
}

export function App() {
  const initial = useMemo(() => buildInitialState(), []);

  const [persona, setPersona] = useState<PersonaRole>('Salesperson');
  const [segmentFilter, setSegmentFilter] = useState<CustomerSegment | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<ActiveTab>('cockpit');

  const [policy, setPolicy] = useState<PolicyConfig>(initial.policy);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    initial.opportunities,
  );
  const [suppressedDuplicates, setSuppressedDuplicates] = useState<Opportunity[]>(
    initial.suppressedDuplicates,
  );
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(initial.auditEvents);

  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string>(
    initial.opportunities[0]?.id ?? 'OPP-APEX-BP01',
  );
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const accountMap = useMemo(
    () => new Map(ACCOUNTS.map((a) => [a.id, a])),
    [],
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
    }, 3500);
  };

  // Segment-filtered opportunities
  const filteredOpportunities = useMemo(() => {
    if (segmentFilter === 'ALL') return opportunities;
    return opportunities.filter(
      (o) => accountMap.get(o.accountId)?.segment === segmentFilter,
    );
  }, [opportunities, segmentFilter, accountMap]);

  // Selected opportunity (falls back gracefully when segment filter changes)
  const selectedOpportunity = useMemo(() => {
    const direct = filteredOpportunities.find(
      (o) => o.id === selectedOpportunityId,
    );
    return direct ?? filteredOpportunities[0] ?? opportunities[0];
  }, [filteredOpportunities, selectedOpportunityId, opportunities]);

  const selectedAccount =
    accountMap.get(selectedOpportunity.accountId) ?? ACCOUNTS[0];

  // Global Header KPIs
  const kpis = useMemo(() => {
    const eligible = filteredOpportunities.filter(
      (o) =>
        o.status !== 'BLOCKED_GUARDRAIL' && o.status !== 'INSUFFICIENT_DATA',
    );
    let oneTime = 0;
    let arr = 0;
    let cost = 0;
    let quotedCount = 0;
    let slaBreachCount = 0;

    for (const opp of eligible) {
      const q = calculateQuoteSummary(opp, PRODUCT_CATALOG, policy);
      oneTime += q.oneTimeRevenueInr;
      arr += q.recurringArrInr;
      cost += q.totalCostInr;
      if (opp.status === 'QUOTED') quotedCount += 1;
      if (opp.slaBreached) slaBreachCount += 1;
    }

    const totalRev = oneTime + arr;
    const blendedMarginPct =
      totalRev > 0 ? ((totalRev - cost) / totalRev) * 100 : 0;

    return {
      activePipelineOneTimeInr: oneTime,
      recurringArrInr: arr,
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
      if (
        segmentFilter !== 'ALL' &&
        acc &&
        acc.segment !== segmentFilter
      ) {
        setSegmentFilter('ALL');
      }
      setSelectedOpportunityId(match.id);
    } else {
      showToast(
        `No open gap opportunity mapped for ${accountMap.get(accountId)?.name ?? accountId} (check unknown-data protection).`,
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
          ORDER_LINES,
          CONTRACTS,
          PRODUCT_CATALOG,
          policy,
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
      showToast(`Accepted ${target.id} — routed to ${lead?.name} (${policy.leadSplitPct}%) + ${collab?.name} (${policy.collaboratorSplitPct}%).`);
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

  const handleSimulateSlaBreach = (opportunityId: string) => {
    const target = opportunities.find((o) => o.id === opportunityId);
    if (!target) return;
    const acc = accountMap.get(target.accountId);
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
    showToast(`48h SLA Breach simulated on ${target.id}: reassigned to ${newOwner?.name}.`);
  };

  const handleUpdatePolicy = (patch: Partial<PolicyConfig>) => {
    const nextPolicy = { ...policy, ...patch };
    setPolicy(nextPolicy);
    setOpportunities((prev) =>
      reEvaluateOpportunitiesForPolicy(
        prev,
        ACCOUNTS,
        ORDER_LINES,
        CONTRACTS,
        PRODUCT_CATALOG,
        nextPolicy,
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
      summary: `Updated governance policy: Margin Floor ${nextPolicy.marginFloorPct}%, Credit Split ${nextPolicy.leadSplitPct}/${nextPolicy.collaboratorSplitPct}.`,
    };
    setAuditEvents((prev) => [ev, ...prev]);
  };

  const handleResetDemo = () => {
    const fresh = buildInitialState();
    setPolicy(fresh.policy);
    setOpportunities(fresh.opportunities);
    setSuppressedDuplicates(fresh.suppressedDuplicates);
    setAuditEvents(fresh.auditEvents);
    setSegmentFilter('ALL');
    setPersona('Salesperson');
    setActiveTab('cockpit');
    setSelectedOpportunityId(fresh.opportunities[0]?.id ?? 'OPP-APEX-BP01');
    setQuoteDrawerOpen(false);
    showToast('Prototype state reset to initial demo baseline.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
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
        kpis={kpis}
        policy={policy}
        onResetDemo={handleResetDemo}
      />

      {/* Toast notification */}
      {toastMessage && (
        <div className="fixed bottom-4 left-4 z-50 max-w-md rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-amber-200 shadow-lg sm:left-auto sm:right-4">
          {toastMessage}
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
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
                    accounts={ACCOUNTS}
                    catalog={PRODUCT_CATALOG}
                    blueprints={SOLUTION_BLUEPRINTS}
                    reps={SALES_REPS}
                    policy={policy}
                  />
                </div>
                <div className="lg:col-span-8 xl:col-span-8">
                  <Account360
                    account={selectedAccount}
                    allAccounts={ACCOUNTS}
                    selectedOpportunity={selectedOpportunity}
                    orderLines={ORDER_LINES}
                    contracts={CONTRACTS}
                    blueprints={SOLUTION_BLUEPRINTS}
                    catalog={PRODUCT_CATALOG}
                    reps={SALES_REPS}
                    policy={policy}
                    onSelectAccount={handleSelectAccount}
                    onToggleAddOn={handleToggleAddOn}
                    onAcceptOpportunity={handleAcceptOpportunity}
                    onOpenQuoteDrawer={() => setQuoteDrawerOpen(true)}
                  />
                </div>
              </div>
            ) : (
              <SalesHeadConsole
                opportunities={filteredOpportunities}
                suppressedDuplicates={suppressedDuplicates}
                accounts={ACCOUNTS}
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
            accounts={ACCOUNTS}
            orderLines={ORDER_LINES}
            contracts={CONTRACTS}
            catalog={PRODUCT_CATALOG}
            blueprints={SOLUTION_BLUEPRINTS}
            opportunities={opportunities}
            suppressedDuplicates={suppressedDuplicates}
          />
        )}

        {activeTab === 'pilot' && (
          <PilotGovernanceView
            onStartDemoWalkthrough={() => {
              setSegmentFilter('ALL');
              setPersona('Salesperson');
              setActiveTab('cockpit');
              setSelectedOpportunityId('OPP-APEX-BP01');
              showToast('Walkthrough ready: Apex Infra Systems selected.');
            }}
          />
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
