# SolutionPulse — B2B Wallet-Share & Solution-Selling Cockpit

**Creative Newtech Limited × Entrepreneurship Cell, IIT Bombay Hackathon | Problem Statement 1**  
*Branch: `feat/finals-upgrade` (Finals Competition Release)*

SolutionPulse is an explainable, guardrail-enforced B2B decision-support cockpit designed to help Creative Newtech Limited identify compatible cross-sell, integrated solution-bundle, and recurring ARR/AMC opportunities across its customer network without proportionally expanding sales headcount.

---

## Key Capabilities

1. **Executive Landing Page (`#/`) & Jury Demo Entry (`src/components/LandingPage.tsx`)**
   - Executive narrative with an interactive **Solution Opportunity Graph** derived directly from `PRODUCT_CATALOG` and `SOLUTION_BLUEPRINTS`, plus direct bypass (`#/app`) and 1-click **Guided Jury Demo**.

2. **Customer 360, Data Validation & Interaction Signals (`src/engine/validation.ts`, `src/engine/installedBase.ts`)**
   - Normalizes legacy SKU aliases (`FORTI-NGFW-400` → `NGFW-PRO-400`), converts USD lines to INR, deduplicates shadow orders, quarantines conflicting records, flags stale accounts, and isolates `UNKNOWN_DATA` fields from `TRUE_GAP` until manually rep-verified.
   - Incorporates 9 `CustomerInteraction` signal types (`MEETING`, `ENQUIRY`, `OBJECTION`, `REJECTED_OFFER`, `STATED_REQUIREMENT`, etc.).

3. **Solution Opportunity Graph & 3-Layer Intelligence (`src/engine/solutionGraph.ts`, `src/engine/opportunityEngine.ts`)**
   - **Layer 1 (Hard Guardrails):** Compatibility tags/prerequisites, segment fit, active contract exclusion, stock, configurable gross-margin floor (default 14%), data freshness, and `OBJECTION_HOLD` checks.
   - **Layer 2 (Bayesian Peer Cohorts):** Computes trailing-12M attach rates deterministically from active peers + 36 traceable `HISTORICAL_COHORT_RECORDS`, smoothed with Beta(2,2) prior and `minCohortSupport = 3`.
   - **Layer 3 (Transparent Ranking & Graph Optimizer):** Auditable 0–100 score breakdown + constraint-aware bundle optimizer.

4. **Canonical Deduplication, 5-Item Queue & Complete Revenue Lifecycle**
   - Deduplicates cross-blueprint and cross-division overlaps on `${accountId}::${sku}::window` while preserving supporting blueprint evidence.
   - Caps active rep queues at 5 opportunities and holds overflow in `DEFERRED_CAPACITY`.
   - Full lifecycle (`DETECTED` → `ASSIGNED` → `ACCEPTED` → `QUOTED` → `NEGOTIATION` → `WON`/`LOST`/`EXPIRED`/`DISMISSED`) with strict separation between **Forecast**, **Quoted**, and **Invoice-Realized Revenue**.

5. **Intelligence & Evidence Lab + Pilot & Governance Center**
   - Interactive **9-Scenario Recommendation Rejection Lab**, **Commercial Impact Simulator** (Conservative/Base/Optimistic, no hardware/ARR double counting), **Scale Benchmarks (`15`–`12,000` accounts × `6`/`18` blueprints)**, **Weight Sensitivity Analyzer**, **Leakage-Safe Synthetic Evaluation**, **6-Month Pilot Decision Gates**, and **DPDP Act 2023 / Cybersecurity Assessment**.

---

## Local Commands

```bash
npm install
npm test          # Runs comprehensive Vitest verification suite
npm run benchmark # Reproduces 15 -> 12,000 account scale benchmarks (seed=20261212)
npm run build     # TypeScript check + Vite production bundle
npm run dev       # Starts local development server (100% offline-capable demo)
```

Use the **Reset** button in the top navigation bar at any time to clear browser `localStorage` (`solutionpulse_demo_state_v2`) and restore the deterministic demonstration baseline.

---

## Documentation Index

- [Baseline Audit](docs/BASELINE_AUDIT.md)
- [Requirement Traceability Matrix](docs/REQUIREMENT_TRACEABILITY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data Model & Lineage](docs/DATA_MODEL.md)
- [Recommendation Engine & Graph](docs/RECOMMENDATION_ENGINE.md)
- [Evaluation Methodology](docs/EVALUATION_METHODOLOGY.md)
- [Measured Benchmark Results](docs/BENCHMARK_RESULTS.md)
- [Commercial Impact Methodology](docs/COMMERCIAL_IMPACT.md)
- [Six-Month Pilot Design](docs/SIX_MONTH_PILOT.md)
- [Security & DPDP Assessment](docs/SECURITY_AND_GOVERNANCE.md)
- [Implemented vs. Simulated Matrix](docs/IMPLEMENTED_VS_SIMULATED.md)
- [5-Minute Jury Demo Script](docs/DEMO_SCRIPT.md)
- [30 Adversarial Jury Q&As](docs/JURY_QUESTIONS.md)
- [Final Verification Report](docs/FINAL_VERIFICATION_REPORT.md)
