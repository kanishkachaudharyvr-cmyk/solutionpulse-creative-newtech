# 3-Layer Recommendation Engine, Graph Optimizer & Routing

## 1. Three-Layer Intelligence
- **Layer 1 — Deterministic Hard Guardrails (`runGuardrailChecks`):** Evaluates 6 hard gates *before* ranking: (1) SKU compatibility & prerequisites, (2) Segment suitability, (3) Active contract exclusion, (4) Stock & configurable Gross-Margin Floor (default 14%), (5) Data freshness & conflict check, (6) Customer objection hold (`OBJECTION_HOLD`). Every rejection carries machine-readable `RejectionReasonCode`s.
- **Layer 2 — Bayesian-Smoothed Peer Cohort Evidence (`computePeerEvidence`):** Computes observed attach `k / n` from active peer accounts (excluding target & future records) plus `HISTORICAL_COHORT_RECORDS`. Applies Beta(`α=2, β=2`) smoothing (`(k+2)/(n+4)`) and enforces `minCohortSupport = 3`, emitting `INSUFFICIENT_DATA` for sparse niches (`ACC-009`).
- **Layer 3 — Transparent Weighted Ranking (`computeTransparentScore`):** Linear decomposition across Blueprint Gap (25), Peer Attach (25), Recency (15), Renewal Proximity (15), Segment Relevance (10), Margin Suitability (10), and positive Interaction Signal (+4), capped at 100. Explicitly labeled a ranking heuristic—not a calibrated purchase probability.

## 2. Solution Opportunity Graph (`src/engine/solutionGraph.ts`)
Models 9 typed relationships (`REQUIRES`, `COMPLEMENTS`, `CONFLICTS_WITH`, `SUBSTITUTES`, `BELONGS_TO_SOLUTION`, `ENABLES_SERVICE`, `OWNS`, `SUBSCRIBES_TO`, `RENEWAL_DUE`) and runs `optimizeSolutionBundle()` to select compliant SKU + annuity combinations maximizing blueprint completeness and blended margin within optional budget caps.

## 3. Canonical Deduplication, Attention Budget & Lifecycle
- **Canonical Key:** `${accountId}::${recommendedSku}::2026-Q4` merges cross-division and cross-blueprint duplicates while preserving `supportingBlueprintIds`.
- **5-Item Queue Cap:** Limits active queue per rep to 5 items; overflow transitions cleanly to `DEFERRED_CAPACITY` with queue aging tracked.
- **Full Revenue Lifecycle:** `DETECTED`/`ASSIGNED` → `ACCEPTED` → `QUOTED` → `NEGOTIATION` → `WON`/`LOST`/`EXPIRED`/`DISMISSED`. `WON` keeps realized revenue at `₹0` until `recordInvoiceSettlementTransition()` logs an invoice reference.
