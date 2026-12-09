# Implemented vs. Simulated Capability Matrix

| Capability | Status | Exact Details & Production Dependency |
| :--- | :--- | :--- |
| **8-Entity Canonical Schema & Cleaning** | **Implemented** | `validation.ts` normalizes SKUs, converts USD→INR, deduplicates orders, quarantines conflicts & flags stale feeds. |
| **Installed Base & `UNKNOWN_DATA` Protection** | **Implemented** | `installedBase.ts` derives ownership strictly from `VALID` orders & contracts; isolates unverified fields. |
| **Solution Opportunity Graph & Bundle Optimizer** | **Implemented** | `solutionGraph.ts` models 9 edge types and runs constraint-aware bundle selection. |
| **3-Layer Engine, Bayesian Cohorts & Rejection Lab** | **Implemented** | `opportunityEngine.ts` computes traceable `k/n` + Beta(2,2) smoothing, 6 hard gates, cross-BP dedup & 9-scenario lab. |
| **Scale Benchmark Suite (`15` → `12,000` accounts)** | **Implemented (In-Memory Synthetic)** | `benchmark.ts` + `npm run benchmark` measures real CPU/heap performance; production needs DB/ETL I/O tuning. |
| **Lifecycle (`DETECTED`→`WON`/`LOST`) & Invoice Settlement** | **Simulated (Browser `localStorage`)** | Enforces state machine & realized-revenue separation locally; production needs ERP invoice webhooks & multi-user DB. |
| **Persona RBAC, 48h SLA Scheduler & Audit Log** | **Simulated (Client-Side)** | UI persona switcher & manual 48h breach trigger; production needs OIDC RBAC, background cron & append-only DB audit. |
| **14% Margin Floor, 70/30 Split, 48h SLA & Pilot Gates** | **Proposed Policy** | Configurable assumptions requiring Creative Newtech executive sign-off before field pilot. |
