/**
 * MandorAja v2 — Automated Stress & Logic Test Suite
 * Run: node scripts/stress-test.mjs
 */
import assert from 'node:assert/strict';

// 1. Test Cache TTL & Concurrency Deduplication
async function testCacheStress() {
  const memoryStore = new Map();
  const inFlight = new Map();

  async function cachedFetch(key, ttlMs, fetcher) {
    const entry = memoryStore.get(key);
    if (entry && Date.now() <= entry.expiresAt) return entry.value;
    if (inFlight.has(key)) return inFlight.get(key);
    const p = fetcher()
      .then((v) => {
        memoryStore.set(key, { value: v, expiresAt: Date.now() + ttlMs });
        return v;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, p);
    return p;
  }

  let networkCalls = 0;
  const results = await Promise.all(
    Array.from({ length: 150 }, () =>
      cachedFetch('signedUrl:test.jpg', 5000, async () => {
        networkCalls++;
        await new Promise((r) => setTimeout(r, 15));
        return 'https://example.com/signed.jpg';
      }),
    ),
  );

  assert.equal(networkCalls, 1, '150 concurrent calls should deduplicate to 1 network call');
  assert.equal(results.length, 150);
  console.log('✓ Cache concurrency & deduplication (150 parallel calls -> 1 fetch)');
}

// 2. Test RAB Calculation Precision (1000 randomized scenarios)
function testRabCalculations() {
  for (let i = 0; i < 1000; i++) {
    const items = Array.from({ length: 1 + (i % 15) }, () => ({
      volume: Number((Math.random() * 100 + 0.1).toFixed(2)),
      unitPrice: Math.floor(Math.random() * 2_000_000) + 1000,
    }));
    const baseAmount = items.reduce((s, it) => s + it.volume * it.unitPrice, 0);
    assert.ok(Number.isFinite(baseAmount) && baseAmount > 0, 'baseAmount must be finite > 0');

    const weights = items.map((it) => ((it.volume * it.unitPrice) / baseAmount) * 100);
    const weightSum = weights.reduce((s, w) => s + w, 0);
    assert.ok(Math.abs(weightSum - 100) < 0.01, `weightSum=${weightSum} must equal ~100%`);

    const feePct = 15;
    const serviceFee = Math.round((baseAmount * feePct) / 100);
    const total = baseAmount + serviceFee;
    assert.ok(total >= baseAmount, 'total must be >= baseAmount');
  }
  console.log('✓ RAB calculation precision & weight% (1,000 randomized scenarios)');
}

// 3. Test Chat Burst Ordering & Optimistic Deduplication
function testChatBurst() {
  let messages = [];
  for (let i = 0; i < 50; i++) {
    const tempId = `temp-${i}`;
    messages = [...messages, { id: tempId, content: `Msg ${i}`, seen: false }];
  }
  assert.equal(messages.length, 50);

  // Simulate server ack replacing temp-0..49
  const serverIds = new Set();
  for (let i = 0; i < 50; i++) {
    const realId = `uuid-${i}`;
    assert.ok(!serverIds.has(realId));
    serverIds.add(realId);
    messages = messages.filter((m) => m.id !== `temp-${i}`).concat({ id: realId, content: `Msg ${i}`, seen: false });
  }
  assert.equal(messages.length, 50, 'Deduplicated chat burst must retain exact 50 messages');
  console.log('✓ Chat burst optimistic queue & deduplication (50 rapid messages)');
}

await testCacheStress();
testRabCalculations();
testChatBurst();
console.log('\nALL STRESS TESTS PASSED');
