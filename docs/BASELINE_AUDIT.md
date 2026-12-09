# Phase 0 — Baseline Forensic Audit

**Audit Date:** 2026-12-09  
**Audited Branch:** `main` (commit `c3a4571`), branched to `feat/finals-upgrade`  
**Live Deployment Inspected:** `https://solutionpulse-creative-newtech.vercel.app/`  
**Authoritative References:** `CNL x IIT Bombay_Hackathon_Problem statements (1).pdf` (PS-1) & `SolutionPulse_Hackathon_Submission (1).pdf`

---

## 1. Existing Architecture Inventory

| Layer | File(s) | Purpose & Observations |
| :--- | :--- | :--- |
| **Domain Types** | `src/types/domain.ts` | Defines `Account`, `ProductSku`, `OrderLine`, `ContractAnnuity`, `SolutionBlueprint`, `SalesRep`, `Opportunity`, `AuditEvent`, `PolicyConfig`, `QuoteSummary`. **Missing:** `CustomerInteraction` entity, full closed-revenue lifecycle (`DETECTED`→`ASSIGNED`→`ACCEPTED`→`QUOTED`→`NEGOTIATION`→`WON`/`LOST`/`EXPIRED`/`DISMISSED`), realized vs. quoted revenue fields, and Solution Opportunity Graph structures. |
| **Seed Data** | `src/data/seed.ts` | 15 synthetic accounts across 4 segments (`System Integrator`: 4, `Enterprise`: 5, `Reseller`: 3, `Sub-Distributor`: 3), 26 SKUs across 6 divisions, 6 blueprints (`BP-01`..`BP-06`), 24 order lines (1 `UNKNOWN_FIELD`), 5 contracts, 6 reps. **Missing:** `CustomerInteraction` records, explicit historical cohort ledger, 18-blueprint scale catalog, and invoice settlement records for realized revenue. |
| **Installed-Base Engine** | `src/engine/installedBase.ts` | Cleanly filters `VALID` order lines + active/expiring contracts and isolates `UNKNOWN_DATA` slots from `TRUE_GAP`. Unused `_account` parameter left from initial refactor. |
| **Opportunity Engine** | `src/engine/opportunityEngine.ts` | **Critical findings:** (1) `generateInitialOpportunities()` uses a hardcoded `candidates` list rather than dynamic discovery across accounts × blueprints × graph dependencies; (2) Every candidate uses a hardcoded `cohortOverride` (e.g., `cohortSize: 11, attachCount: 9` for `Apex Infra Systems`) instead of deriving peer cohorts from traceable records; (3) `dedupKey` includes `blueprintId` (`accountId::blueprintId::sku::window`), failing to catch cross-blueprint commercial duplicates for the same SKU; (4) Lifecycle ends at `QUOTED` / `REASSIGNED` with no `WON`/`LOST`/realized-revenue states; (5) No Bayesian smoothing on sparse cohorts. |
| **UI Components** | `GlobalHeader.tsx`, `RepQueue.tsx`, `Account360.tsx`, `QuoteDrawer.tsx`, `SalesHeadConsole.tsx`, `DataLabView.tsx`, `PilotGovernanceView.tsx` | Responsive desktop & mobile cockpit. **Gaps:** (1) No executive landing page (`Phase 17`) with Jury Demo entry point; (2) `RepQueue` defaults to `ALL` reps pushing `Apex Infra Systems` (`83/100`) to rank #6 outside the initial 5-item view, and deferred overflow items are only counted in a footnote without queue aging/backlog inspection; (3) Missing interactive **Recommendation Rejection Lab** (`Phase 6`), **Commercial Impact Simulator** (`Phase 7`), **Scale Benchmark Lab** (`Phase 8`), **Evaluation Runner** (`Phase 9`), **Interactive 6-Month Pilot Decision Dashboard** (`Phase 10`), and **DPDP/Security Assessment** (`Phase 11`); (4) No browser-local persistence or quote export. |
| **Verification** | `src/engine/__tests__/solutionPulse.test.ts` | 6 unit/domain tests passing (`342ms` test runtime). No property/invariant tests, no lifecycle closure/realized-revenue tests, no cross-blueprint dedup test, no benchmark reproducibility test, no UI workflow integration tests. |

---

## 2. Critical Data Consistency Finding (Phase 1 Investigation)

* **Discrepancy:** Both `seed.ts` and the submission PDF state that the active synthetic dataset has **15 accounts**, of which **4 are System Integrators** (`ACC-001`, `ACC-002`, `ACC-007`, `ACC-014`). However, `OPP-APEX-BP01` in `opportunityEngine.ts` (and Slide 5 / Slide 9 of the submission PDF) cites **`9 of 11 comparable System Integrators`** via a hardcoded `cohortOverride`.
* **Root Cause:** `cohortOverride` bypassed `computePeerEvidence()`, leaving no traceable underlying records for the 11-account SI denominator or the other cohort counts.
* **Resolution Plan:**
  1. Remove `cohortOverride` entirely so zero displayed statistics are hardcoded.
  2. Explicitly model a traceable **Trailing-12M Historical Cohort Deployment Ledger** (`HISTORICAL_COHORT_RECORDS`, anonymized historical B2B deployments across all 4 segments with explicit `recordId`, `segment`, `industry`, `anchorSkus`, `attachedSkus`, `observationWindow`, and `sourceSystem`) alongside the 15 active accounts.
  3. Compute peer cohorts deterministically from `(active peers excluding target account + historical cohort records within the valid observation window)`, reporting both **raw observed attach (`k/n`)**, **Bayesian-smoothed attach rate (Beta prior)**, **sample size**, and **evidence strength**.

---

## 3. Baseline Verification Snapshot (Pre-Upgrade)

* `npm test` (`vitest run`): **1 file, 6/6 tests passed** (`7.87s` total, `342ms` test execution).
* `npm run build` (`tsc -b && vite build`): Succeeds cleanly (`tsc -b` 0 errors; `dist/index.html` 0.81 kB, `dist/assets/index-CvKdCIr_.css` 30.75 kB, `dist/assets/index-B3tj4SFo.js` 360.18 kB in `36.26s`).
* **Known Responsive / UX Baseline Notes:** Previous browser inspection (`127.0.0.1:4173` & `solutionpulse-creative-newtech.vercel.app`) confirmed zero console errors and functioning `OPEN -> ACCEPTED -> QUOTED` and `SLA_BREACH -> REASSIGNED` flows; responsive fixes already landed on `main` (`aef73ac`).
