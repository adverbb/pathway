# Pathway implementation checklist

The public demo is browser-local. See the [production roadmap](ROADMAP.md) for current milestones and approval gates.

## Phase 1 — baseline and academic correctness
- [x] Preserve local planner records and existing course/assignment model
- [x] Unit-weighted GPA, P/NP/W/F and explicit repeat exclusions
- [x] Points and weighted categories, ungraded and extra credit, dropped/missing work
- [x] Forecast GPA and target grade calculations
- [x] Course status/semester organization and undo

## Phase 2 — data and security
- [x] Local storage and account migration with explicit import choice
- [x] SQLite versioned schema, user/session/record relations, index and foreign keys
- [x] Per-account authorization, revisions, conflict protection, CSRF/origin checks
- [x] Account deletion with password and confirmation; record and session cascade
- [x] Database backup command and health check
- [ ] Production identity provider (Google OAuth/OIDC, verified email, recovery and account linking)
- [ ] Hosted privacy/security review, data retention and recovery policies
- [ ] Managed database migration if scaling to multiple instances

## Phase 3 — planning and experience
- [x] Compact overview, progressive disclosure, responsive course and assignment views
- [x] Search autocomplete, fuzzy ranking, command palette, keyboard and highlights
- [x] Optional onboarding, local demo targeting UCLA
- [x] Course catalog import, CSV review/import/export, calendar export
- [x] Requirements with source, status, catalog year and university comparison
- [x] Student-entered prerequisite planning check
- [ ] Authorized statewide articulation ingestion, TAG/ADT rule modeling and source updates
- [x] Bounded prerequisite and corequisite scheduling against a reviewed dataset
- [ ] Institution-specific repeat, AP/IB and renewal rules
- [x] Local text and scanned transcript imports with row review and bulk editing
- [ ] Authorized Canvas/LMS integration
- [ ] Opt-in reminders and production feedback channel

## Phase 4 — platform and deployment
- [x] Public landing, privacy information and search metadata
- [x] Installable PWA assets, offline public-shell cache, update prompt
- [x] Static build, container configuration, HTTPS origin and backup procedures
- [x] Public GitHub repository, CI and release archive
- [ ] Custom domain and managed identity for an approved public account rollout
- [ ] Production errors/health monitoring and disaster-recovery drills
- [ ] Cross-browser device matrix, independent accessibility and security assessment
- [ ] Production Lighthouse/Core Web Vitals measurements

## Auth provider decision

The current password/session service is a development and single-instance pilot. Prioritize managed authentication before a public account launch. Supabase Auth is a suitable candidate for Google OAuth, email verification, password recovery and managed sessions. Set up the provider project and Google credentials only after the owner approves them. Keep a stable provider user ID linked to the existing student record and use server-verified identity for authorization. Do not store a service-role key in the browser. Migration of pilot accounts must be consent-based and preserve their JSON backups; never attempt to transfer their passwords.
