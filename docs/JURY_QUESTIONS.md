# Adversarial Jury Simulation — 30 Challenging Questions & Evidence-Backed Answers

Prepared across 8 simulated reviewers: **Creative Newtech CMD, CRO, CTO, CFO, Enterprise Sales Director, Data Science Researcher, Cybersecurity Reviewer, and IIT Bombay Technical Judge.**

---

### Creative Newtech CMD & Commercial Strategy (Q1–Q5)

**Q1. Why should Creative Newtech build SolutionPulse instead of telling our CRM team to run a weekly Excel report?**  
- *Answer:* Siloed division reports don't enforce compatibility tags, don't block sub-floor margin promos before a rep pitches them, don't deduplicate cross-division overlaps, and dump 50+ noisy rows on reps. SolutionPulse combines blueprint completeness, 6 hard guardrails, a 5-item attention budget, and a 1-click Draft BOM quote.  
- *Code/Test:* `src/engine/opportunityEngine.ts`, `src/engine/solutionGraph.ts`; Vitest #4–#6.  
- *Limitation:* Requires nightly ERP/CRM ETL in production.

**Q2. Won't this just increase hardware discounting to hit cross-sell targets?**  
- *Answer:* Layer-1 `GR-MARGIN` hard-blocks any SKU or bundle whose blended margin falls below the configurable floor (default 14%), regardless of popularity score. Our bundle optimizer actively attaches high-margin recurring annuities (`38–44%`) to lift blended margin.  
- *Code/Test:* `runGuardrailChecks()`, `optimizeSolutionBundle()`; Vitest #4.  
- *Live Demo:* Inspect `LAB-02` (`BULK-DISP-75` 9.5% blocked) in Rejection Lab.

**Q3. How do you actually increase revenue without adding sales headcount?**  
- *Answer:* Two mechanisms: (1) strict **5-item rep queue cap** prevents rep alert overload (`DEFERRED_CAPACITY` holds overflow safely), and (2) pre-validated Draft BOM generation + CSV export cuts quote-prep friction while specialists handle technical scoping under the 70/30 model.  
- *Code/Test:* `RepQueue.tsx`, `QuoteDrawer.tsx`; Vitest #6.

**Q4. Does SolutionPulse claim to calculate true customer wallet share?**  
- *Answer:* Only where an IT spend denominator exists (`estimatedItBudgetInr` with uncertainty band). Otherwise, we explicitly refuse to fabricate wallet-share percentages and track observable proxy KPIs: Captured Spend, Cross-Sell Revenue, Blueprint Completeness %, and ARR/Account.  
- *Code/Docs:* `Account360.tsx`, `docs/COMMERCIAL_IMPACT.md`.

**Q5. How do you prevent double counting hardware revenue and recurring ARR in executive ROI claims?**  
- *Answer:* `computeCommercialImpact()` calculates one-time incremental revenue separately from annualized ARR and prorates 6-month pilot recurring revenue at 50% in-period recognition.  
- *Code/Test:* `src/engine/commercialImpact.ts`; Vitest #10.

---

### Chief Revenue Officer & Enterprise Sales Director (Q6–Q10)

**Q6. What stops Networking and Compute reps from fighting over the same customer?**  
- *Answer:* Canonical deduplication (`accountId::sku::window`) produces **one** commercial opportunity with **one** accountable Lead Owner plus a matched Division Specialist under a configurable 70/30 credit split, preserving multiple supporting blueprints.  
- *Code/Test:* `generateInitialOpportunities()`; Vitest #5.

**Q7. Is the 70/30 split and 48-hour SLA forced on our business?**  
- *Answer:* No—both are clearly labelled as proposed demo policies. The Sales Head Console includes live policy controls (`marginFloorPct`, `leadSplitPct/collaboratorSplitPct`, `slaHoursLimit`), and company policy approval is required before pilot launch.  
- *Code:* `SalesHeadConsole.tsx`, `DEFAULT_POLICY`.

**Q8. What happens when a rep ignores an opportunity or has 9 eligible gaps?**  
- *Answer:* Only the top 5 enter the active queue; items 6+ enter `DEFERRED_CAPACITY` with queue aging tracked so nothing is lost. Unactioned active items past 48h escalate deterministically to the designated backup rep.  
- *Code/Test:* `RepQueue.tsx`, `simulateSlaBreachTransition()`; Vitest #6 & #7.

**Q9. If a customer already rejected a product last week, will the system embarrass the rep by pitching it again?**  
- *Answer:* No. `CustomerInteraction` captures `OBJECTION` and `REJECTED_OFFER` events (`OBJECTION_HOLD`), triggering Layer-1 `GR-INTERACTION` rejection (demonstrated live on `ACC-006` Vindhya `COOL-INROW-20KW`).  
- *Code/Test:* `runGuardrailChecks()`, Rejection Lab `LAB-09`; Vitest #4.

**Q10. How do you know a `WON` deal actually brought in cash and margin?**  
- *Answer:* `closeOpportunityTransition(..., 'WON')` explicitly keeps `realizedOneTimeInr = 0` and `realizedArrInr = 0` until `recordInvoiceSettlementTransition()` links an ERP invoice reference.  
- *Code/Test:* `Account360.tsx`, `recordInvoiceSettlementTransition()`; Vitest #7.

---

### Data Science Researcher & IIT Bombay Technical Judge (Q11–Q18)

**Q11. Why did your Round-1 PDF mention 4 System Integrators in 15 accounts but "9 of 11 comparable SIs" in the worked example?**  
- *Answer:* Our forensic audit caught that discrepancy: the earlier prototype used a hardcoded `cohortOverride` for `9/11`. We removed `cohortOverride` completely and explicitly modelled a traceable 36-record `HISTORICAL_COHORT_RECORDS` ledger (`src/data/historicalCohort.ts`). Now `2 active SI peers + 9 historical SI records = 11` is computed reproducibly from traceable rows (`7/11` raw, `60%` Bayesian smoothed).  
- *Code/Test:* `computePeerEvidence()`; Vitest #2.

**Q12. What prevents a 1-of-1 tiny cohort from showing a 100% attach rate?**  
- *Answer:* We apply Beta(`α=2, β=2`) Bayesian smoothing `(k+2)/(n+4)` AND enforce `minCohortSupport ≥ 3`, emitting `INSUFFICIENT_DATA` on sparse niches like `ACC-009` MetroLink.  
- *Code/Test:* `computePeerEvidence()`; Vitest #8.

**Q13. Is your 0–100 score a calibrated probability of purchase?**  
- *Answer:* No—and we never claim it is. It is a transparent linear ranking heuristic; Brier score is strictly reserved for calibrated supervised models once pilot outcome labels exist.  
- *Code/Docs:* `Account360.tsx`, `docs/EVALUATION_METHODOLOGY.md`.

**Q14. Why not train XGBoost or a GNN right now?**  
- *Answer:* Without Creative Newtech's historical labelled acceptance/win logs, training a supervised ML model on synthetic outcomes would overfit our own assumptions and create false confidence. Transparent weights + hard rules + graph structure deliver immediate explainable value and collect clean labels during the 6-month pilot.

**Q15. How do you prevent temporal and parent-child leakage in offline evaluation?**  
- *Answer:* `runSyntheticEvaluation()` cuts off features at `2026-10-15`, excludes post-cutoff orders/contracts, excludes self from peer cohorts, and evaluates on the held-out window (`2026-10-16..2026-12-09`) with parent/child accounts kept together.  
- *Code/Test:* `src/engine/evaluation.ts`; Vitest #10.

**Q16. Can your common-cohort baseline beat you if everyone buys high-volume promos?**  
- *Answer:* Our counterexample (`BULK-DISP-75`, 83% popularity, 9.5% margin) shows Common-Cohort ranks it high *only by violating the 14% margin guardrail*, whereas SolutionPulse maintains 0% guardrail violations.  
- *Code:* `src/engine/evaluation.ts`.

**Q17. Your blueprints look static—how does the Solution Opportunity Graph actually help?**  
- *Answer:* `buildSolutionOpportunityGraph()` models 9 typed relationships (`REQUIRES`, `COMPLEMENTS`, `CONFLICTS_WITH`, `SUBSTITUTES`, `ENABLES_SERVICE`, etc.), powering `optimizeSolutionBundle()` to substitute compliant SKUs (`ZTNA-LITE-50` for tighter budgets) and attach high-margin recurring services automatically.  
- *Code/Test:* `src/engine/solutionGraph.ts`; Vitest #9.

**Q18. Can you vary the scoring weights without breaking eligibility?**  
- *Answer:* Yes—the Weight Sensitivity Analyzer in Intelligence Lab adjusts weights dynamically while Layer-1 hard constraints remain invariant upstream.

---

### CTO, Scale & Engineering Reliability (Q19–Q24)

**Q19. 15 accounts is tiny. What happens at 12,000 accounts and 18 blueprints?**  
- *Answer:* `npm run benchmark` runs our deterministic seeded generator (`seed=20261212`) across 15 to 12,000 accounts × 18 blueprints on Node v24.13.0 (Intel Pentium 4417U 2.30GHz): scoring + dedup + guardrails completes in **2,862.98 ms** (`4,191 accounts/sec`, `P50=0.0908ms`, `P95=0.5805ms`, `111.8 MB` heap, `85,243` cross-BP duplicates suppressed).  
- *Limitation:* In-memory JS benchmark; production also requires database I/O and ETL batch sizing.

**Q20. What optimization prevented O(N²) blowup at 12,000 accounts?**  
- *Answer:* Pre-indexing orders, contracts, and interactions into `Map<accountId, ...>` plus caching segment-blueprint peer cohorts in `runIndexedScaleScoring()`.

**Q21. What happens when ERP has duplicate orders, USD invoices, or legacy SKU names?**  
- *Answer:* `validateAndNormalizeDataset()` normalizes SKU aliases (`FORTI-NGFW-400` → `NGFW-PRO-400`), converts USD (`$3,690` → `₹3,09,960`), deduplicates shadow ERP/CRM orders (`ORD-9012`), quarantines `CONFLICTING_RECORD` lines, and flags stale accounts (`>120d`).  
- *Code/Test:* `src/engine/validation.ts`; Vitest #1.

**Q22. How do you guarantee missing ERP data doesn't trigger embarrassing cold calls?**  
- *Answer:* Unverified fields stay `UNKNOWN_DATA` (`ACC-005` `legacy_perimeter_fw_serial`) and are excluded from gap recommendations until a rep explicitly clears them via `DATA_VERIFIED`.  
- *Code/Test:* `installedBase.ts`; Vitest #8.

**Q23. Are your outputs deterministic across repeated runs?**  
- *Answer:* Yes—seeded Mulberry32 PRNG and deterministic sorting ensure identical inputs produce identical outputs across runs (`deterministicVerified: true` in benchmark + Vitest #10).

**Q24. What breaks if venue Wi-Fi fails at IIT Bombay?**  
- *Answer:* Zero backend dependencies—the entire React + TypeScript engine runs locally (`npm run preview` / `npm run dev`) with `localStorage` persistence and 1-click Reset.

---

### Cybersecurity, Regulatory Reviewer & CFO (Q25–Q30)

**Q25. Is this DPDP Act 2023 compliant today?**  
- *Answer:* We make no false compliance claim. Our prototype stores zero real PII, GSTIN, or PAN. `docs/SECURITY_AND_GOVERNANCE.md` maps DPDP obligations for production CRM contact processing (purpose limitation, minimization, retention, correction/deletion).

**Q26. Can a salesperson switch to the "Sales Head" button in DevTools and lower the margin floor?**  
- *Answer:* Yes, in this client-side prototype—we explicitly disclose that the persona switcher is a UI demo control, NOT server-enforced RBAC. Production requires OIDC/SSO JWT claims and server-side policy authorization.

**Q27. Is your "Immutable Governance Audit Log" truly immutable?**  
- *Answer:* No—in browser `localStorage`, a user can clear storage. We renamed the UI label to **Session Governance Event Log** and documented that production requires append-only database audit tables with WORM retention.

**Q28. How do you prevent treatment contamination in the 6-month pilot?**  
- *Answer:* Randomize at the **salesperson or territory cluster level** rather than splitting accounts inside the same rep's portfolio, and stratify by segment, spend, product mix, and recency.

**Q29. Under what exact condition would you STOP the 6-month pilot?**  
- *Answer:* Negative net incremental gross profit (`≤ ₹0`), severe gross-margin dilution (`< -1.5 pp`), collapsed rep adoption (`< 55%`), or persistent data completeness `< 80%`.  
- *Code:* `evaluatePilotDecision()` in `src/engine/pilotGovernance.ts`.

**Q30. What is required after December 12 to take SolutionPulse to Creative Newtech production?**  
- *Answer:* (1) Read-only SAP/Tally/Zoho ETL pipelines, (2) Backend API + PostgreSQL/append-only audit store, (3) OIDC/SSO RBAC, (4) Background 48h SLA cron & email/Teams notifications, and (5) Leadership sign-off on margin floor, 70/30 credit split, and pilot thresholds.
