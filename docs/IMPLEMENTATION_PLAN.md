# Implementation Plan — SolutionPulse Finals Upgrade

**Branch:** `feat/finals-upgrade`  
**Target:** Complete P0, P1, P2, and Phase 17 enhancements cleanly with zero fabricated claims.

## Execution Sequence

1. **P0 — Data Integrity, Customer Interactions & Traceable Cohorts (`Phase 1`)**
   - Expand `src/types/domain.ts` with `CustomerInteraction`, `HistoricalCohortRecord`, full `OpportunityStatus` lifecycle (`DETECTED`, `ASSIGNED`, `ACCEPTED`, `QUOTED`, `NEGOTIATION`, `WON`, `LOST`, `EXPIRED`, `DISMISSED`), `InvoiceSettlement`, `SolutionGraphEdge`, and `RejectedOpportunityAudit`.
   - Create `src/data/historicalCohort.ts` (40+ traceable historical synthetic deployments resolving the 4 vs. 11 System Integrator discrepancy honestly and reproducibly) and `CustomerInteraction` fixtures in `src/data/seed.ts`.
   - Create `src/engine/validation.ts` for schema validation, canonical SKU normalization, currency/timestamp validation, duplicate order resolution, freshness scoring, and conflicting-record flagging.

2. **P2/P0 — Solution Opportunity Graph & 3-Layer Intelligence (`Phase 2 & 3`)**
   - Create `src/engine/solutionGraph.ts` modeling `REQUIRES`, `COMPLEMENTS`, `CONFLICTS_WITH`, `SUBSTITUTES`, `BELONGS_TO_SOLUTION`, `ENABLES_SERVICE`, `OWNS`, `SUBSCRIBES_TO`, `RENEWAL_DUE`.
   - Implement deterministic constraint-aware bundle optimizer recommending compliant SKU + service combinations maximizing blueprint completeness and margin subject to budget & compatibility.
   - Update `src/engine/opportunityEngine.ts` to discover opportunities dynamically from the graph + blueprints, compute Bayesian-smoothed Layer-2 peer-cohort evidence from traceable records (no `cohortOverride`), enforce Layer-1 hard gates with structured machine-readable rejection reasons, perform **cross-blueprint canonical commercial deduplication** (`accountId::sku::window` preserving `supportingBlueprintIds`), and implement full lifecycle transitions + realized revenue separation + queue capacity overflow (`deferredQueue` + aging).

3. **P1 — Commercial Impact, Scale Benchmarks, Evaluation & Pilot (`Phase 7, 8, 9, 10`)**
   - `src/engine/commercialImpact.ts`: Conservative / Base / Optimistic simulator preventing double counting of hardware vs. recurring ARR, separating 6-month recognized revenue from annualized ARR, and computing wallet-share proxy metrics transparently.
   - `src/engine/syntheticGenerator.ts` & `src/engine/benchmark.ts` (+ `scripts/run-benchmark.ts`): Deterministic seeded generator (`15` to `12,000`+ accounts, `6` & `18` blueprints) measuring generation, validation, computation, P50/P95/P99 latency, memory, and determinism.
   - `src/engine/evaluation.ts`: Leakage-safe chronological synthetic evaluation comparing Weighted Ranking vs. Rule-Only & Common-Cohort baselines (`Precision@K`, `Recall@K`, `NDCG@K`, coverage, guardrail violation rate, duplicate rate, plus adversarial counterexamples).
   - `src/engine/pilotGovernance.ts`: Quantified 6-month pilot decision classifier (`SCALE`, `ITERATE`, `STOP`) using proposed company-approval thresholds.

4. **P0/P1/P2 — Product Experience, Rejection Lab & Executive Landing (`Phase 6, 11, 12, 14, 17`)**
   - `src/components/LandingPage.tsx`: Award-worthy obsidian/midnight-navy & champagne-gold executive landing page (`#/` default route, `#/app` direct bypass) featuring an interactive **Solution Opportunity Graph** derived directly from `PRODUCT_CATALOG` and `SOLUTION_BLUEPRINTS`, plus a prominent **Jury Demo** entry point.
   - Upgrade Cockpit views:
     - `ExecutiveCommandCenter.tsx` (Pipeline, One-Time, ARR, Realized Revenue, Gross Profit, Completeness, Productivity, Governance Exceptions, Pilot status).
     - `RepQueue.tsx` (Default rep view showing Apex Infra Systems immediately, active 5-item cap + visible deferred backlog & aging, queue capacity enforcement).
     - `Account360.tsx` (Customer interaction history, graph-powered bundle optimizer, full lifecycle progression `ACCEPTED → QUOTED → NEGOTIATION → WON/LOST` + invoice settlement for realized revenue, score & cohort confidence cards).
     - `QuoteDrawer.tsx` (BOM export CSV / Print view, strict realized vs. quoted distinction).
     - `DataLabView.tsx` (`Intelligence & Evidence Lab`: **Recommendation Rejection Lab** running the real engine across 9 reproducible scenarios, Weight Sensitivity Analyzer, Cohort Evidence, Lineage, Scale Benchmark results, Leakage-Safe Evaluation results).
     - `PilotGovernanceView.tsx` (Interactive 6-month pilot decision dashboard + DPDP Act 2023 & cybersecurity risk register + Implemented vs. Simulated matrix).
   - Deterministic Jury Demo Mode + `localStorage` persistence with clear single-user demo disclosure & safe Reset Demo.

5. **Verification, Benchmarks, Adversarial Review & Docs (`Phase 13, 15, 16`)**
   - Expand `src/engine/__tests__/solutionPulse.test.ts` covering all 13+ critical invariants (including property/boundary tests).
   - Run `npm test`, `npm run benchmark`, `npm run build`, and Playwright headless desktop + mobile verification.
   - Author all required `docs/*.md` files + 30+ adversarial jury Q&As + final scorecard & PDF change summary.
