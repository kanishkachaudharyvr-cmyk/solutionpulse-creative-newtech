# SolutionPulse — B2B Wallet-Share & Solution-Selling Cockpit

**Creative Newtech Limited × Entrepreneurship Cell, IIT Bombay Hackathon | Problem Statement 1**

SolutionPulse is an explainable, decision-support workflow cockpit designed to help Creative Newtech identify cross-sell, integrated solution-bundle, and recurring ARR/AMC opportunities across its existing B2B customer network (Sub-Distributors, Resellers, System Integrators, and Enterprise accounts) without proportionally expanding sales headcount.

---

## Core Capabilities Implemented

1. **Unified Customer 360 & Blueprint Completeness (`src/engine/installedBase.ts`)**
   - Consolidates account identity, parent/child hierarchies, purchase order lines, installed-base SKUs, active/expiring annuity contracts, and data quality flags.
   - Evaluates each account against **6 implemented Reference Architectures (Solution Blueprints)** (`BP-01` to `BP-06`), classifying every slot cleanly into `INSTALLED`, `TRUE_GAP`, or `UNKNOWN_DATA` (ensuring missing ERP fields are never falsely pitched as missing products).

2. **3-Layer Explainable Opportunity Detection (`src/engine/opportunityEngine.ts`)**
   - **Layer 1 (Hard Constraints):** Pre-ranking gates for SKU compatibility tags, customer segment suitability, active contract exclusion, and a configurable **Gross-Margin Floor** (default 14%) that cannot be overridden by a high score.
   - **Layer 2 (Peer-Cohort Evidence):** Calculates trailing 12M peer attach rates subject to minimum cohort support (`minCohortSupport = 3`); sparse cohorts automatically produce an `INSUFFICIENT_DATA` state instead of fabricated predictions.
   - **Layer 3 (Transparent Weighted Score):** 0–100 score decomposed across Blueprint Gap (25), Peer-Cohort Attach (25), Purchase Recency (15), Renewal Proximity (15), Segment Relevance (10), and Margin Suitability (10), with explicit reason codes.

3. **Deterministic Routing, 5-Item Queue & SLA Governance**
   - Deduplicates signals per `(accountId, blueprintId, recommendedSku, window)` and logs suppressed duplicates.
   - Caps each rep's active queue at **5 prioritised opportunities** to prevent alert fatigue.
   - Assigns **1 accountable Lead Owner** and **1 Specialist Collaborator** with a configurable **70% / 30% credit split** (proposed demo policy requiring company approval).
   - Enforces a **48-hour SLA policy** with a deterministic **Simulate 48h Breach** escalation & reassignment action and an immutable audit log.

4. **Signal-to-Draft-Quote Workflow (`src/components/QuoteDrawer.tsx`)**
   - Live Draft BOM builder separating **One-Time Hardware/Software Revenue** from **Recurring ARR/AMC Revenue**, calculating **Blended Gross Margin %** against the floor guardrail, and displaying exact 70/30 credit attribution.

5. **Data Lab & Six-Month Pilot Plan (`DataLabView.tsx`, `PilotGovernanceView.tsx`)**
   - Full schema, cleaning pipeline, leakage-safe offline evaluation protocol (`Precision@10`, `NDCG@10`, `Brier Score`, chronological splits), 6-month matched-cohort pilot design (`1,500 pilot vs 1,500 control` planning scenario), risk register, and explicit assumptions.

---

## Implemented vs. Simulated Functions (Transparency Disclosure)

| Capability | Prototype Implementation | Production Requirement |
| :--- | :--- | :--- |
| **Customer, Order, Contract & SKU Data** | 15 synthetic accounts, 6 blueprints, synthetic orders/contracts (`src/data/seed.ts`) | Live SAP-ERP, Tally, ZohoCRM & renewal register ETL connectors |
| **Installed-Base & Gap Detection** | Implemented client-side deterministic engine (`installedBase.ts`) | Scheduled warehouse sync + MDM entity resolution |
| **3-Layer Scoring & Guardrails** | Implemented transparent weighted scoring & hard gates (`opportunityEngine.ts`) | Supervised propensity model once labelled outcome logs mature |
| **Accept, Quote & SLA Escalation** | Deterministic local-state transitions & audit log (`App.tsx`) | Backend workflow service, 48h cron scheduler, notifications & RBAC |

---

## Local Development & Verification

```bash
npm install
npm test        # Runs Vitest acceptance tests (arithmetic, compatibility, dedup, margin guardrail, SLA, unknown data)
npm run build   # TypeScript check + Vite production bundle
npm run dev     # Starts local dev server
```
