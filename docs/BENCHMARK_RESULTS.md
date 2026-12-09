# Enterprise-Scale Synthetic Benchmark Results

**Reproduce locally:** `npm run benchmark` (`scripts/run-benchmark.ts`)  
**Seed:** `20261212` | **Warm-up:** `15 accounts` | **Repetitions per tier:** `3`  
**Measured Hardware / Runtime:** Node `v24.13.0` | OS `win32 10.0.26300` | CPU `Intel(R) Pentium(R) CPU 4417U @ 2.30GHz (4 cores)`

---

## 1. Measured Results — 6 Blueprints

| Accounts | Data Gen (ms) | Validation (ms) | Scoring (ms) | Total (ms) | Throughput (acc/s) | P50 (ms) | P95 (ms) | P99 (ms) | Eligible Opps | Guardrail Rejected | Heap (MB) | Deterministic |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| 15 | 0.26 | 0.22 | 10.77 | 11.25 | 1,393 | 0.4054 | 4.0970 | 4.0970 | 27 | 25 | 31.65 | `true` |
| 100 | 0.79 | 0.99 | 55.77 | 57.55 | 1,793 | 0.0865 | 1.3477 | 6.5892 | 210 | 147 | 30.37 | `true` |
| 1,000 | 7.87 | 16.07 | 205.18 | 229.12 | 4,874 | 0.0623 | 0.5125 | 4.2808 | 2,136 | 1,413 | 38.20 | `true` |
| 5,000 | 31.58 | 51.52 | 705.70 | 788.80 | 7,085 | 0.0537 | 0.1991 | 1.5491 | 10,524 | 7,117 | 60.88 | `true` |
| 12,000 | 26.91 | 200.10 | 2,260.96 | 2,487.97 | 5,307 | 0.0529 | 0.2015 | 2.5068 | 25,149 | 17,114 | 58.15 | `true` |

## 2. Measured Results — Expanded 18-Blueprint Catalogue

| Accounts | Data Gen (ms) | Validation (ms) | Scoring (ms) | Total (ms) | Throughput (acc/s) | P50 (ms) | P95 (ms) | P99 (ms) | Eligible Opps | Cross-BP Dup Suppressed | Guardrail Rejected | Heap (MB) | Deterministic |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| 15 | 0.34 | 0.10 | 21.32 | 21.76 | 704 | 0.3184 | 0.9832 | 0.9832 | 28 | 105 | 25 | 62.60 | `true` |
| 100 | 8.79 | 1.49 | 51.00 | 61.28 | 1,961 | 0.1027 | 1.7385 | 6.4642 | 212 | 717 | 148 | 77.68 | `true` |
| 1,000 | 17.33 | 11.08 | 320.00 | 348.41 | 3,125 | 0.0851 | 0.7736 | 4.3950 | 2,177 | 7,151 | 1,425 | 47.04 | `true` |
| 5,000 | 16.28 | 57.37 | 1,194.03 | 1,267.68 | 4,187 | 0.0850 | 0.5430 | 3.6843 | 10,743 | 35,585 | 7,201 | 86.06 | `true` |
| 12,000 | 36.31 | 135.65 | 2,862.98 | 3,034.94 | 4,191 | 0.0908 | 0.5805 | 3.8563 | 25,647 | 85,243 | 17,333 | 111.80 | `true` |

## 3. Optimizations Applied & Scope Limitations
- **Indexed Pre-Aggregation:** `runIndexedScaleScoring()` pre-indexes orders, contracts, and interactions by `accountId` and caches segment-blueprint cohorts, avoiding O(N²) full-dataset scans.
- **Limitations:** Benchmarks measure pure in-memory JavaScript engine throughput on synthetic records. Production enterprise scalability also requires database connection pooling, warehouse ETL throughput, background job queues, and multi-user API concurrency testing.
