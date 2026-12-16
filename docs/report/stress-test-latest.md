# MandorAja v2 — Stress Test Report

- **Executed At:** 2026-12-16T13:09:58.187Z
- **Status:** ALL PASSED
- **Total Duration:** 399.37 ms

| Scenario | Duration (ms) | Status |
| :--- | ---: | :--- |
| 1. Cache Stampede (200 parallel) & TTL Eviction | 87.78 | PASS |
| 2. Slow Network (300ms), Timeout Abort & Retry Recovery | 297.61 | PASS |
| 3. Chunked SecureStore Rotation & Shrink Cleanup (100 cycles) | 3.43 | PASS |
| 4. RAB WBS Precision, Percentage/Flat Fee & Edge Cases (1,000 runs) | 8.89 | PASS |
| 5. Chat Burst (50 msgs) & Identical-Message 1-to-1 Reconciliation | 1.46 | PASS |
| 6. Security Sanitization & Upload Extension Fuzzing | 0.2 | PASS |
