const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:3001').replace(/\/$/, '');

interface Scenario {
  name: string;
  path: string;
  requests: number;
  concurrency: number;
}

const scenarios: Scenario[] = [
  { name: 'health', path: '/api/health', requests: 300, concurrency: 20 },
  { name: 'catalog_exercises', path: '/api/catalog/exercises', requests: 200, concurrency: 10 },
];

function percentile(sorted: number[], value: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((value / 100) * sorted.length) - 1));
  return sorted[index] ?? 0;
}

async function runScenario(scenario: Scenario) {
  const latencies: number[] = [];
  let failures = 0;
  let cursor = 0;
  const started = performance.now();
  async function worker() {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= scenario.requests) return;
      const start = performance.now();
      try {
        const response = await fetch(`${baseUrl}${scenario.path}`);
        await response.arrayBuffer();
        if (!response.ok) failures += 1;
      } catch {
        failures += 1;
      } finally {
        latencies.push(performance.now() - start);
      }
    }
  }
  await Promise.all(Array.from({ length: scenario.concurrency }, () => worker()));
  const elapsedMs = performance.now() - started;
  const sorted = [...latencies].sort((a, b) => a - b);
  return {
    ...scenario,
    elapsedMs: Math.round(elapsedMs),
    throughputRps: Number((scenario.requests / (elapsedMs / 1000)).toFixed(1)),
    failures,
    p50ms: Number(percentile(sorted, 50).toFixed(1)),
    p95ms: Number(percentile(sorted, 95).toFixed(1)),
    p99ms: Number(percentile(sorted, 99).toFixed(1)),
  };
}

const results = [];
for (const scenario of scenarios) results.push(await runScenario(scenario));
console.log(JSON.stringify({ baseUrl, type: 'local HTTP smoke, not capacity certification', results }, null, 2));
if (results.some((result) => result.failures > 0)) process.exitCode = 1;
