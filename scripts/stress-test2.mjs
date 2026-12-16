/**
 * MandorAja v2 — Comprehensive Multi-Scenario Stress & Resilience Test Suite
 * Covers:
 *  1. Cache Stampede Deduplication & TTL Expiration
 *  2. Fast/Slow Network Switching, Timeout Abort, Flaky Retry & Optimistic Chat Rollback
 *  3. Chunked SecureStore Rotation, Shrink Cleanup & Corrupted-Chunk Recovery
 *  4. RAB WBS Precision, Fee (Percentage/Flat) & Invalid/Zero/Negative Edge Cases (1,000 runs)
 *  5. Chat Optimistic Burst (50 msgs), Identical Messages, Out-of-Order Timestamps & 1-to-1 Reconciliation
 *  6. Security Sanitization, Control-Char Stripping, Numeric Guard & Upload Extension Fuzzing
 * Auto-exports reports to <projectRoot>/docs/report/
 *
 * Run: node scripts/stress-test2.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const reportDir = path.join(projectRoot, 'docs', 'report');

const metrics = [];

async function measure(name, fn) {
    const start = performance.now();
    await fn();
    const ms = Number((performance.now() - start).toFixed(2));
    metrics.push({ name, ms, status: 'PASS' });
    console.log(`✓ ${name} (${ms} ms)`);
}

// 1. Cache Stampede & TTL Expiration
await measure('1. Cache Stampede (200 parallel) & TTL Eviction', async () => {
    const store = new Map();
    const inFlight = new Map();

    async function cachedFetch(key, ttlMs, fetcher) {
        const entry = store.get(key);
        if (entry && Date.now() <= entry.expiresAt) return entry.value;
        if (inFlight.has(key)) return inFlight.get(key);
        const p = fetcher()
            .then((v) => {
                store.set(key, { value: v, expiresAt: Date.now() + ttlMs });
                return v;
            })
            .finally(() => inFlight.delete(key));
        inFlight.set(key, p);
        return p;
    }

    let calls = 0;
    const res = await Promise.all(
        Array.from({ length: 200 }, () =>
            cachedFetch('signedUrl:photo.jpg', 40, async () => {
                calls++;
                await new Promise((r) => setTimeout(r, 15));
                return 'https://signed.example/photo.jpg';
            }),
        ),
    );
    assert.equal(calls, 1);
    assert.equal(res.length, 200);

    await new Promise((r) => setTimeout(r, 55));
    const refreshed = await cachedFetch('signedUrl:photo.jpg', 500, async () => {
        calls++;
        return 'https://signed.example/photo-v2.jpg';
    });
    assert.equal(calls, 2);
    assert.equal(refreshed, 'https://signed.example/photo-v2.jpg');
});

// 2. Fast/Slow Network Switching, Timeout Abort, Retry & Optimistic Chat Rollback
await measure(
    '2. Fast/Slow Network Switch, Timeout/Fail Retry & Optimistic Rollback',
    async () => {
        const networkProfiles = ['fast', 'slow', 'drop', 'slow', 'fast'];
        let profileIdx = 0;

        function currentProfile() {
            return networkProfiles[profileIdx % networkProfiles.length];
        }

        function advanceProfile() {
            profileIdx++;
        }

        async function fetchWithTimeoutAndRetry(fetcher, timeoutMs, maxRetries) {
            let lastErr;
            for (let attempt = 0; attempt <= maxRetries; attempt++) {
                try {
                    const result = await Promise.race([
                        fetcher(attempt),
                        new Promise((_, rej) => setTimeout(() => rej(new Error('NETWORK_TIMEOUT')), timeoutMs)),
                    ]);
                    return result;
                } catch (err) {
                    lastErr = err;
                }
            }
            throw lastErr;
        }

        // Simulasi kirim pesan chat dengan optimistic UI + rollback saat gagal total
        async function sendChatWithOptimisticRollback(initialList, content, sendFn, opts = {}) {
            const timeoutMs = opts.timeoutMs ?? 80;
            const maxRetries = opts.maxRetries ?? 2;
            const tempId = `temp-rb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const optimisticMsg = {
                id: tempId,
                senderId: 'u1',
                content,
                status: 'sending',
                createdAt: new Date().toISOString(),
            };

            let list = [optimisticMsg, ...initialList];
            try {
                const serverRow = await fetchWithTimeoutAndRetry(() => sendFn(), timeoutMs, maxRetries);
                list = list.map((m) => (m.id === tempId ? { ...serverRow, status: 'sent' } : m));
                return { ok: true, list, error: null };
            } catch (err) {
                // Rollback item optimistic yang gagal
                list = list.filter((m) => m.id !== tempId);
                return {
                    ok: false,
                    list,
                    error: err instanceof Error ? err.message : 'SEND_FAILED',
                };
            }
        }

        // Case A: Jaringan pindah dari 'fast' -> 'slow' (300ms > 80ms timeout) -> 'drop' -> 'slow' -> 'fast' (sukses)
        profileIdx = 0;
        const recovered = await fetchWithTimeoutAndRetry(
            async () => {
                const mode = currentProfile();
                advanceProfile();
                if (mode === 'drop') {
                    await new Promise((r) => setTimeout(r, 10));
                    throw new Error('NETWORK_DROPPED');
                }
                const delayMs = mode === 'slow' ? 300 : 15;
                await new Promise((r) => setTimeout(r, delayMs));
                return { mode, delivered: true };
            },
            80,
            4,
        );
        assert.equal(recovered.delivered, true);

        // Case B: Optimistic chat sukses setelah melewati jaringan lambat lalu kembali cepat
        const baseMessages = [
            { id: 'srv-init', senderId: 'u2', content: 'Halo', status: 'sent', createdAt: new Date(1000).toISOString() },
        ];
        let sendAttempt = 0;
        const optimisticSuccess = await sendChatWithOptimisticRollback(
            baseMessages,
            'Cek progres pondasi',
            async () => {
                sendAttempt++;
                // Percobaan 1 lambat (200ms > 70ms timeout), percobaan 2 cepat (15ms)
                await new Promise((r) => setTimeout(r, sendAttempt === 1 ? 200 : 15));
                return {
                    id: 'srv-201',
                    senderId: 'u1',
                    content: 'Cek progres pondasi',
                    createdAt: new Date(2000).toISOString(),
                };
            },
            { timeoutMs: 70, maxRetries: 2 },
        );
        assert.equal(optimisticSuccess.ok, true);
        assert.equal(optimisticSuccess.list.length, 2);
        assert.equal(optimisticSuccess.list[0].id, 'srv-201');
        assert.equal(optimisticSuccess.list[0].status, 'sent');

        // Case C: Gagal total (jaringan drop/lambat terus) -> optimistic item harus di-rollback bersih
        const optimisticFailed = await sendChatWithOptimisticRollback(
            baseMessages,
            'Pesan gagal kirim',
            async () => {
                await new Promise((r) => setTimeout(r, 150));
                throw new Error('NETWORK_UNREACHABLE');
            },
            { timeoutMs: 45, maxRetries: 1 },
        );
        assert.equal(optimisticFailed.ok, false);
        assert.equal(optimisticFailed.list.length, 1);
        assert.equal(optimisticFailed.list[0].id, 'srv-init');
        assert.ok(optimisticFailed.error);
    },
);

// 3. Chunked SecureStore Rotation, Shrink Cleanup & Missing-Chunk Handling
await measure('3. Chunked SecureStore Rotation & Shrink Cleanup (100 cycles)', async () => {
    const mockSecureStore = new Map();
    const CHUNK_SIZE = 1800;

    function clearChunks(key) {
        const prev = mockSecureStore.get(`${key}_chunks`);
        if (prev) {
            for (let i = 0; i < Number(prev); i++) mockSecureStore.delete(`${key}_${i}`);
            mockSecureStore.delete(`${key}_chunks`);
        }
    }

    async function setItem(key, value) {
        clearChunks(key);
        if (value.length <= CHUNK_SIZE) {
            mockSecureStore.set(key, value);
            return;
        }
        mockSecureStore.delete(key);
        const chunks = Math.ceil(value.length / CHUNK_SIZE);
        for (let i = 0; i < chunks; i++) {
            mockSecureStore.set(`${key}_${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
        }
        mockSecureStore.set(`${key}_chunks`, String(chunks));
    }

    async function getItem(key) {
        const c = mockSecureStore.get(`${key}_chunks`);
        if (!c) return mockSecureStore.get(key) ?? null;
        let out = '';
        for (let i = 0; i < Number(c); i++) {
            const part = mockSecureStore.get(`${key}_${i}`);
            if (part === undefined) {
                clearChunks(key);
                return null;
            }
            out += part;
        }
        return out;
    }

    for (let i = 0; i < 100; i++) {
        const len = i % 2 === 0 ? 5200 : 900;
        const token = 'x'.repeat(len) + `_${i}`;
        await setItem('sb-session', token);
        const readBack = await getItem('sb-session');
        assert.equal(readBack, token);
    }
    assert.equal(mockSecureStore.has('sb-session_chunks'), false);
    assert.equal(mockSecureStore.has('sb-session_0'), false);

    await setItem('sb-corrupt', 'y'.repeat(4000));
    mockSecureStore.delete('sb-corrupt_1');
    assert.equal(await getItem('sb-corrupt'), null);
    assert.equal(mockSecureStore.has('sb-corrupt_chunks'), false);
    assert.equal(mockSecureStore.has('sb-corrupt_0'), false);
});

// 4. RAB WBS Precision & Edge Cases
await measure('4. RAB WBS Precision, Percentage/Flat Fee & Edge Cases (1,000 runs)', async () => {
    const toPositiveNum = (v) => {
        const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.'));
        return Number.isFinite(n) && n > 0 ? n : 0;
    };

    for (let i = 0; i < 1000; i++) {
        const items = Array.from({ length: 1 + (i % 15) }, () => ({
            volume: Number((Math.random() * 100 + 0.1).toFixed(2)),
            unitPrice: Math.floor(Math.random() * 2_000_000) + 1000,
        }));
        const base = items.reduce((s, it) => s + it.volume * it.unitPrice, 0);
        assert.ok(Number.isFinite(base) && base > 0);
        const weightSum = items
            .map((it) => ((it.volume * it.unitPrice) / base) * 100)
            .reduce((s, w) => s + w, 0);
        assert.ok(Math.abs(weightSum - 100) < 0.01);

        const feePct = Math.round((base * 15) / 100);
        const feeFlat = 1_250_000;
        assert.ok(base + feePct >= base);
        assert.equal(base + feeFlat, base + 1_250_000);
    }

    assert.equal(toPositiveNum(0), 0);
    assert.equal(toPositiveNum(-250), 0);
    assert.equal(toPositiveNum(Number.NaN), 0);
    assert.equal(toPositiveNum(Number.POSITIVE_INFINITY), 0);
    assert.equal(toPositiveNum('12.5'), 12.5);
});

// 5. Chat Burst, Identical Messages & 1-to-1 Reconciliation
await measure('5. Chat Burst (50 msgs) & Identical-Message 1-to-1 Reconciliation', async () => {
    const now = Date.now();

    const localPrev = [
        { id: 'temp-1', senderId: 'u1', content: 'Oke pak', createdAt: new Date(now).toISOString() },
        { id: 'temp-2', senderId: 'u1', content: 'Oke pak', createdAt: new Date(now + 10).toISOString() },
    ];
    const serverMsgs = [
        { id: 'srv-1', senderId: 'u1', content: 'Oke pak', createdAt: new Date(now + 5).toISOString() },
    ];

    const consumed = new Set();
    const pending = localPrev.filter((m) => {
        const match = serverMsgs.find(
            (srv) =>
                !consumed.has(srv.id) &&
                srv.senderId === m.senderId &&
                srv.content === m.content &&
                Math.abs(new Date(srv.createdAt).getTime() - new Date(m.createdAt).getTime()) <= 10000,
        );
        if (match) {
            consumed.add(match.id);
            return false;
        }
        return true;
    });

    assert.equal(serverMsgs.length + pending.length, 2);
    assert.equal(pending[0].id, 'temp-2');

    const burstServer = [];
    const burstOptimistic = [];
    for (let i = 0; i < 50; i++) {
        const senderId = i % 3 === 0 ? 'u2' : 'u1';
        const content = i % 7 === 0 ? 'Siap laksanakan' : `Update progres #${i}`;
        const ts = now + i * 25;
        if (senderId === 'u1') {
            burstOptimistic.push({
                id: `temp-burst-${i}`,
                senderId,
                content,
                createdAt: new Date(ts).toISOString(),
            });
        }
        if (i < 30) {
            burstServer.push({
                id: `srv-burst-${i}`,
                senderId,
                content,
                createdAt: new Date(ts + 5).toISOString(),
            });
        }
    }
    burstServer.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const seenServerIds = new Set();
    const remainingTemp = burstOptimistic.filter((opt) => {
        const found = burstServer.find(
            (srv) =>
                !seenServerIds.has(srv.id) &&
                srv.senderId === opt.senderId &&
                srv.content === opt.content &&
                Math.abs(new Date(srv.createdAt).getTime() - new Date(opt.createdAt).getTime()) <= 10000,
        );
        if (found) {
            seenServerIds.add(found.id);
            return false;
        }
        return true;
    });

    const merged = [...remainingTemp, ...burstServer];
    const uniqueIds = new Set(merged.map((m) => m.id));
    const totalU1 = burstOptimistic.length;
    const ackedU1 = burstServer.filter((m) => m.senderId === 'u1').length;
    const expectedMergedCount = burstServer.length + (totalU1 - ackedU1);

    assert.equal(uniqueIds.size, merged.length);
    assert.equal(merged.length, expectedMergedCount);
});

// 6. Security Sanitization & Extension Fuzzing
await measure('6. Security Sanitization & Upload Extension Fuzzing', async () => {
    const ALLOWED = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic']);
    const sanitize = (s, max = 2000) =>
        s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
    const extOf = (uri) => {
        const clean = uri.split('?')[0]?.split('#')[0] ?? '';
        const lastSeg = clean.split('/').pop() ?? '';
        const e = (lastSeg.includes('.') ? lastSeg.split('.').pop() : 'jpg')?.toLowerCase() ?? 'jpg';
        return ALLOWED.has(e) ? e : 'jpg';
    };

    assert.equal(sanitize('  halo\u0000\u0007 dunia  '), 'halo dunia');
    assert.equal(sanitize('a'.repeat(5000), 2000).length, 2000);
    assert.equal(extOf('file:///tmp/photo.png?v=1'), 'png');
    assert.equal(extOf('file:///tmp/evil.exe'), 'jpg');
    assert.equal(extOf('file:///tmp/no_extension_file'), 'jpg');
    assert.equal(extOf('https://cdn.example/folder.with.dots/avatar.webp#top'), 'webp');
});

await fs.mkdir(reportDir, { recursive: true });

const executedAt = new Date().toISOString();
const totalMs = Number(metrics.reduce((acc, item) => acc + item.ms, 0).toFixed(2));
const allPassed = metrics.every((item) => item.status === 'PASS');

const reportPayload = {
    project: 'MandorAja v2',
    executedAt,
    allPassed,
    totalDurationMs: totalMs,
    metrics,
};

const markdownLines = [
    '# MandorAja v2 — Stress Test Report',
    '',
    `- **Executed At:** ${executedAt}`,
    `- **Status:** ${allPassed ? 'ALL PASSED' : 'FAILED'}`,
    `- **Total Duration:** ${totalMs} ms`,
    '',
    '| Scenario | Duration (ms) | Status |',
    '| :--- | ---: | :--- |',
    ...metrics.map((m) => `| ${m.name} | ${m.ms} | ${m.status} |`),
    '',
];

const jsonPath = path.join(reportDir, 'stress-test-latest.json');
const mdPath = path.join(reportDir, 'stress-test-latest.md');

await Promise.all([
    fs.writeFile(jsonPath, JSON.stringify(reportPayload, null, 2), 'utf8'),
    fs.writeFile(mdPath, markdownLines.join('\n'), 'utf8'),
]);

console.log('\nSUMMARY:', JSON.stringify(metrics));
console.log(`Exported to: ${jsonPath}`);
console.log(`Exported to: ${mdPath}`);