import os from 'node:os';
import { runScaleBenchmarkSuite } from '../src/engine/benchmark';

const sizes = [15, 100, 1000, 5000, 12000];
const seed = 20261212;
const repetitions = 3;

console.log('=== SolutionPulse Enterprise-Scale Synthetic Benchmark ===');
console.log(`Runtime: Node ${process.version} | OS: ${os.platform()} ${os.release()} | CPU: ${os.cpus()[0]?.model ?? 'Unknown'} (${os.cpus().length} cores)`);
console.log(`Seed: ${seed} | Repetitions per tier: ${repetitions} | Warm-up: 15 accounts\n`);

for (const bpCount of [6, 18] as const) {
  console.log(`--- Blueprint Catalogue: ${bpCount} Blueprints ---`);
  const rows = runScaleBenchmarkSuite(sizes, bpCount, seed, repetitions);
  console.table(
    rows.map((r) => ({
      Accounts: r.accountCount,
      BPs: r.blueprintCount,
      GenMs: r.dataGenMs,
      ValMs: r.validationMs,
      ScoreMs: r.scoringMs,
      TotalMs: r.totalMs,
      'Throughput (acc/s)': r.throughputAccountsPerSec,
      'P50 (ms)': r.p50PerAccountMs,
      'P95 (ms)': r.p95PerAccountMs,
      'P99 (ms)': r.p99PerAccountMs,
      Opps: r.opportunityCount,
      DupSup: r.duplicateSuppressedCount,
      Rejected: r.guardrailRejectedCount,
      'Heap (MB)': r.heapUsedMb,
      Deterministic: r.deterministicVerified,
    })),
  );
  console.log('');
}
