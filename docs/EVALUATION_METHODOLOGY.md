# Leakage-Safe Evaluation Methodology (`src/engine/evaluation.ts`)

## 1. Protocol Design
- **Prediction Unit:** `(Account × Eligible Blueprint Gap)`.
- **Chronological Split:** Features derived strictly from orders and contracts dated `<= 2026-10-15` (pre-cutoff); held-out outcome window evaluates `2026-10-16` to `2026-12-09`.
- **Parent/Child Grouping:** Related parent and subsidiary accounts (`ACC-001` & `ACC-014`) are isolated from self-inclusion and kept in the same evaluation cohort.
- **Separate Labels:** Tracks Acceptance, Draft Quotation, Closed-WON, and Invoice-Realized Revenue independently.

## 2. Baselines & Metrics
Compares **SolutionPulse 3-Layer Weighted** against **Rule-Only** and **Common-Cohort Popularity (No Guardrails)** on `Precision@5`, `Recall@5`, `NDCG@5`, `Coverage %`, `Guardrail Violation Rate %`, and `Duplicate Rate %`.
- *Counterexample included:* Common-Cohort ranks promo `BULK-DISP-75` (9.5% margin) despite violating the 14% floor, whereas SolutionPulse blocks it (`0%` guardrail violation rate).
- **Integrity Disclosure:** All evaluation runs in this repository use synthetic fixtures to verify logical correctness, ranking behavior, and zero temporal leakage—not real-world Creative Newtech win rates. Brier score is reserved strictly for calibrated probabilistic models once labelled production data exists.
