# MandorAja v2 — Stress Test Report

- **Executed At:** 2026-12-16T13:12:22.361Z
- **Status:** ALL PASSED
- **Total Duration:** 319.41 ms

| Scenario | Duration (ms) | Status |
| :--- | ---: | :--- |
| 1. Cache Stampede (200 parallel) & TTL Eviction | 86.47 | PASS |
| 2. Fast/Slow Network Switch, Timeout/Fail Retry & Optimistic Rollback | 224.58 | PASS |
| 3. Chunked SecureStore Rotation & Shrink Cleanup (100 cycles) | 1.24 | PASS |
| 4. RAB WBS Precision, Percentage/Flat Fee & Edge Cases (1,000 runs) | 6.26 | PASS |
| 5. Chat Burst (50 msgs) & Identical-Message 1-to-1 Reconciliation | 0.67 | PASS |
| 6. Security Sanitization & Upload Extension Fuzzing | 0.19 | PASS |
