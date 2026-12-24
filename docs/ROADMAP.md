# Pathway production roadmap

Baseline checkpoint **9f734f6**. The current public release is a browser-local planner. The Python/SQLite account service is a single-instance pilot. Public deployment and external provisioning require owner approval.

## Audit and priorities

| Priority | Finding | Impact and planned response |
| --- | --- | --- |
| P0 | Eligibility evaluation ignores the program deadline on individual requirements. Pass equivalents are applied to any minimum grade. Unit and GPA logic is duplicated across overview and pathway views. | Use consistent grade and unit calculations, enforce the earlier applicable deadline, and flag unresolved repeats or missing dated evidence. |
| P0 | The pilot accepts coarse record shapes, logs arbitrary paths, and has process-local authentication throttling. Account recovery and durable hosting are absent. | Minimize logged data, validate academic fields that influence calculations, bound request reads, add recovery coverage, and keep the pilot private pending managed identity and deployment review. |
| P1 | Academic catalog, registry and student records use separate models. Snapshot imports depend on manual source review. ASSIST campus-major access remains restricted. | Preserve the source-linked COC snapshot and approved-extract workflow. Add versioned rules, unresolved-requirement visibility and a reviewed publishing pipeline before expanding coverage. |
| P1 | Planner renders many views with full HTML replacement. Optimizer runs bounded search on the main thread. OCR has a large lazy-loaded payload. | Measure large-catalog search and interactive work, move scheduling to a worker when profiling warrants it, and separate dashboard/plan controllers incrementally. |
| P1 | Public deployment is static. Pilot sync rewrites one JSON record per user under optimistic revision control and SQLite serializes writes. | Preserve local planning. For a hosted pilot, use managed identity, a same-origin API, managed Postgres with pooling and verified per-user authorization. Normalize only after measuring access patterns and verifying read/write parity. |
| P2 | Local-first flow covers onboarding, transcript review, grades, assignments, transfer plans, scenarios and exports. A nine-item sidebar and dense review dialogs compete for attention. | Preserve the workflows. Lead with the next task, keep upload issues actionable, and validate focus, selected states and mobile layouts with real browser checks. |
| P2 | CI covers JavaScript, Python and builds. Recovery, capacity, accessibility and real-user performance evidence are limited. | Add offline restore verification and synthetic benchmarks, then verify staging rollback, cross-browser flows and field performance before asserting readiness. |
| P3 | External feedback, counselor sharing, administration, hosted reminders and telemetry require identity, consent and data governance. | Define role permissions, data retention and correction workflows before building service-backed screens. Exclude raw queries, transcript contents and student identifiers from product analytics. |

## Implementation checkpoints

1. **Academic safeguards**. Modify academic.js, intelligence.js, intelligence-ui.js and their tests. Acceptance requires consistent published progress, results bounded by the effective deadline, unsupported pass grades and repeats surfaced, and optimizer tests for the same edge cases.
2. **Pilot safeguards and recovery**. Modify server.py, backup tooling tests and operations documentation. Acceptance requires fixed-label request logs, rejection of malformed record values, accurate readiness, successful isolated restore of synthetic data and regression coverage for account isolation, revisions and deletion.
3. **Student workflow and measurement**. Refine the rendered dashboard for a first visit and show how a student gets from transcript to transfer plan. Measure local search and pilot storage/authenticated API under a documented synthetic workload. Verify mobile/desktop and keyboard behavior. Record missing production LCP, INP and CLS measurements.
4. **Managed staging**. Requires owner-approved provider access. Integrate verified identity, recovery and Google sign-in, enforce row ownership, use backward-compatible migrations and validate backup, restore and rollback before inviting real students.
5. **Academic stewardship and launch**. Requires official dataset access and institutional/privacy review. Build source approval, correction and audit workflows before publishing campus eligibility rules. Approve custom domain, contact ownership, terms, analytics collection policies and deployment.

## Progress log

- Baseline and audit recorded before implementation. Update this log with verification evidence at each checkpoint.
- Academic safeguard checkpoint verified with 43 JavaScript tests. Program and requirement deadlines, pass equivalence, unresolved repeated coursework, prerequisite sequencing and duplicate unit projections are covered. Complex repeat/renewal and AP/IB rules still require reviewed campus-specific policies.
- Pilot safeguard checkpoint verified with seven Python tests. Logs use fixed route categories, login and deletion attempts are bounded, and readiness checks database schema. A backup was restored and mutated independently in a temporary database with the original API record intact.
- Student workflow checkpoint verified locally at desktop and phone size. [Verification report](QA.md) includes the fictional transcript correction flow, search and API samples, dependency scan coverage and outstanding field measurements. [Production operations](PRODUCTION.md) records cost and recovery assumptions.
- Managed Google sign-in and email-code recovery implemented behind server configuration. Local provider-stub integration verified same-account sync on a second client, isolation from a same-email pilot account, and deletion. Live Google console, email delivery, hosted API and persistent storage still need owner-approved staging and verification.
- Added and tested a WSGI entry point for a no-cost PythonAnywhere pilot. The free Pathway Supabase project is provisioned. Host account setup, Google OAuth credentials and recovery email delivery remain deployment gates.
