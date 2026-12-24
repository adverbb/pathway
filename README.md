# Pathway — California community college transfer planner

![CI](https://github.com/adverbb/pathway/actions/workflows/ci.yml/badge.svg)
![Stack](https://img.shields.io/badge/stack-HTML%20%7C%20JavaScript%20%7C%20Python-38684d)

Pathway helps California community college students organize coursework, understand grades, and plan transfers to the University of California (UC) and California State University (CSU). It brings courses, assignments, GPA estimates, transfer goals and verified requirements into one searchable workspace.

## Try Pathway

**[Open the live website](https://pathway-transfer-planner.lunarcarat2.chatgpt.site/)** · [Explore the UCLA demo](https://pathway-transfer-planner.lunarcarat2.chatgpt.site/demo) · [Download the source ZIP](https://github.com/adverbb/pathway/archive/refs/heads/main.zip)

The hosted planner is free to use and keeps academic records in the visitor's browser. PDF transcript extraction uses PDF.js and a locally bundled Tesseract OCR engine for scanned pages. Every extracted row requires review. The optional account service can be run locally from the repository.

## Product preview

The screenshots below show the actual application using fictional UCLA transfer-planning data.

![Pathway dashboard with sample UCLA transfer progress](docs/dashboard.png)

![Pathway public landing page](docs/landing.png)

## Features

- **Overview.** Cumulative and transferable GPA, earned and remaining units, current grades, upcoming assignments and a prioritized next action.
- **Courses.** Current, upcoming, completed and withdrawn courses by semester, subject icons, grade checkmarks, notes, bookmarks, professor and department fields.
- **Grading.** Points-based grades, weighted assignment categories, extra credit, ungraded work, configurable GPA forecast and required remaining scores.
- **Transfer planning.** UC/CSU transfer classifications, target university comparison, catalog-year and GE pathway selections, requirement verification, sources and deadlines.
- **Transcript review.** Locally extract course rows from text-based and scanned PDFs, correct fields, bulk-update included course statuses, transfer flags, terms and grades, and undo the last bulk change before import.
- **University exploration.** Official UC and CSU baseline references, source-linked campus-major pathway import, requirement-by-requirement evaluation, TAG and ADT resource links.
- **Course optimizer.** Search shared course alternatives across multiple reviewed pathways, enforce prerequisites, unit limits, term availability, deadlines and locked courses.
- **What-if grades.** Compare and save hypothetical GPA scenarios without editing academic history.
- **Search.** Context-aware autocomplete for courses, community colleges, universities, majors, departments, prerequisites and reviewed transfer requirements, with 200 ms debounce, eight suggestions, relevance ranking, highlights, keyboard navigation and Ctrl/Cmd+K.
- **Data and accounts.** Local browser planning, JSON catalog and backup imports, reviewed CSV course import/export, calendar export, undo for deletions, optional account sync and account deletion.
- **Design.** Responsive layouts, a collapsible desktop sidebar, light and dark themes, progressive disclosure, optional onboarding, an installable offline-capable PWA, and a public product landing page.

## Production development

See the [audit and roadmap](docs/ROADMAP.md), [operations and cost model](docs/PRODUCTION.md), and [verification report](docs/QA.md). The public planner runs in the browser. The optional account service is a development and single-instance pilot.

## Getting started

### Local planning with optional accounts

Requires Python 3.11+ (no pip dependencies). Node.js 22+ is needed only for the automated tests and static build. The npm commands below use the npm CLI included with a standard Node.js installation. If npm is unavailable, run the equivalent Node commands directly: `node --test tests/*.test.cjs`, `node scripts/build.cjs`, and `node --check` for each JavaScript file.

```bash
git clone https://github.com/adverbb/pathway.git
cd pathway
python server.py
```

Open [http://127.0.0.1:8025](http://127.0.0.1:8025). Choose **Start planning** for local mode or **Create account** to try the optional database service. On Windows, `py server.py` also works. The repository is public and can be cloned or downloaded without signing in.

When a Supabase project is configured, the account service supports Google sign-in, one-time email recovery codes and cross-device sync. See the [managed account setup](docs/PRODUCTION.md#managed-account-staging). The server initializes its SQLite schema automatically. The database is created locally at `data/pathway.sqlite3` by default. Neither the database nor exported student backups belong in version control.

### Static hosting (local-only)

```bash
npm run build
```

Publish the generated `dist/` directory, or serve that directory with a local static server. Static mode keeps academic records in your browser and displays an account-service-unavailable message for sign-in. It has no cross-device sync.

Use `PATHWAY_PUBLIC_URL` when building for an approved HTTPS domain to generate the sitemap, canonical URL and social image metadata. The public template already includes titles, descriptions, semantic headings, an icon and robots directives.

## Architecture

Pathway uses browser-native HTML, CSS and JavaScript, with an optional Python standard-library HTTP service and SQLite. There are no third-party application dependencies or paid API integrations.

| File | Responsibilities |
|---|---|
| `index.html` | Public landing page and links to the planner |
| `app.html` | Private planner shell |
| `planner.js` | Planner screens, forms, state migration and persistence |
| `planner-base.css` | Planner component styles |
| `styles.css` | Shared design tokens, responsive layouts and public styling |
| `academic-directory.js`, `catalog-data.js` | Source-scoped search records and contextual catalog filtering |
| `assist.js` | Local approved UC/CSU extract reader and exact COC record matching |
| `vendor/ocr/` | Lazy-loaded OCR engine and English language model |
| `search.js` | Search ranking, highlights and accessible autocomplete |
| `academic.js` | Pure GPA, points, weighted grades and forecasting functions |
| `formats.js` | CSV, calendar and prerequisite helpers |
| `sw.js`, `pwa.js`, `manifest.webmanifest` | Installable public app shell, offline loading and updates |
| `account.js` | Account dialog, local/account separation and sync queue |
| `server.py` | Optional same-origin API, sessions, SQLite and allowlisted assets |
| `privacy.html` | Privacy information and planning limitations |
| `tests/` | JavaScript and Python regression tests |
| `scripts/build.cjs` | Static distribution build and production SEO generation |
| `.github/workflows/ci.yml` | Automated syntax checks, tests and build |
| `Dockerfile` | Optional container deployment |
| `docs/` | Real product screenshots and quality report |

### Search

Data is indexed from student courses, imported catalogs, assignments, professors, course departments, university targets, majors, requirements and official linked resources. Exact and compact code matches are ranked first, followed by prefix/token matches, abbreviations and typo-tolerant matches. The fuzzy rank uses optimal string alignment (Damerau-style adjacent transposition handling) with bounded edit thresholds. For example, `calclus` can find Calculus when it exists in the catalog. The built-in index includes 1,212 COC course records from the 2026–27 published catalog and addendum, 114 California community college directory entries, 31 UC/CSU undergraduate campuses plus Stanford, 166 COC degree/certificate program names and 143 active UCLA program listings. Select your college to filter course suggestions. Other colleges and universities can be extended with reviewed imports. Source links and coverage are documented in [Academic data](docs/ACADEMIC_DATA.md).

### Grade calculations

GPA is a credit-weighted 4.0 estimate. Pass/no-pass and withdrawals are excluded from GPA. Failed letter grades count toward attempted GPA units. Verified repeat-policy exclusions can be applied manually. Current assignment grades use graded points or configured category weights, with ungraded points used for target-grade estimates. Enter extra credit as earned points exceeding possible points, or as a zero-point bonus.

For weighted classes, enter category weights (e.g. `Homework:40, Exams:60`) in the course's Details section and use matching category names for assignments. Weights must total 100%. Academic estimates and transfer classifications depend on student-entered data and institution-specific grading policies.

### Transfer resources

- [ASSIST](https://assist.org/) — official California articulation agreements and transferability.
- [UC transfer admission](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html).
- [CSU transfer admissions](https://www.calstate.edu/apply/transfer).
- [CSU Transfer Planner](https://csutransfer.myliaison.com/).
- [UC TAG](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/uc-transfer-programs/transfer-admission-guarantee-tag.html) and [CSU ADT](https://www.calstate.edu/apply/transfer/pages/ccc-associate-degree-for-transfer.aspx).

The planner supports Cal-GETC, IGETC and CSU GE Breadth as student-selected pathways. It tracks student-entered source and catalog year, status and verification. It does **not** automatically determine authoritative course articulation or certify admission eligibility. Campus/major rules, residency, catalog year, transfer units and repeat policies must be confirmed with official sources and a counselor. No agreements are fabricated. The new planning engine accepts explicitly reviewed, source-linked datasets; see [Academic data format](docs/ACADEMIC_DATA.md). Approved ASSIST UC and CSU standard extracts can be imported in Explore universities, where exact COC course codes, effective terms and units are matched automatically for review. Live agreement synchronization and campus-specific TAG/ADT eligibility formulas require additional official data and approved access.

### Catalog import

In My Courses, expand **Import course catalog** and upload an official catalog as a JSON array:

```json
[
  {"code":"EXAMPLE 101","title":"Example Course","units":3,"department":"Example Department","professor":"Example Instructor"}
]
```

The entry is illustrative. Actual course information must come from the student's institution.

### Install and use offline

Open Pathway through HTTPS or the local loopback server. Use the browser's install menu or Add to Home Screen on a supported device. The service worker caches only the public application shell; it never caches account API responses. On a previously loaded device, local records can be viewed and edited without a network connection. Account mode requires connectivity to load remote records; unsynced account edits remain in the active session, and the app warns before leaving when possible. Export a backup while offline if your changes cannot sync.

### Data portability

Settings includes JSON backups, reviewed course CSV import/export, and an ICS deadline export. CSV import requires code, title and units, checks for duplicate courses in the same term, and shows an import review before merging. Assignments can be marked missing or excluded from course grades. Student-entered prerequisite codes provide a planning-only dependency check.

## Privacy and security

Local records remain in browser storage. Optional accounts store a normalized email, salted scrypt password hash, hashed expiring session token, and a revisioned JSON academic record associated with a user ID in SQLite. API reads and writes require the matching session. Cross-origin writes are rejected. Static serving uses a file allowlist, so credentials, database files, Git configuration and backups cannot be downloaded through the web server.

For HTTPS hosting, the server uses a Secure, HttpOnly session cookie. The supplied pilot service uses an origin check, request-size limits, rate limiting, validated payloads, and optimistic revision conflicts. The browser queues account changes; if a conflict occurs, it preserves the unsynced record so the student can export it before reloading. Local records remain separate from account records.

The service is intended for a small, single-instance pilot. Before broader public rollout, add managed identity with Google OAuth, verified email/password recovery, monitoring, a hardened production gateway, regular encrypted backups, security and accessibility review, and operational data retention policies.

## Configuration and deployment

Copy `.env.example` as a reference and set environment variables in your process or host configuration. No secrets are needed to start the local development service.

| Variable | Default | Description |
|---|---|---|
| `PATHWAY_ORIGIN` | http://127.0.0.1:8025 | Exact public origin. Must be HTTPS for a non-loopback service. |
| `PATHWAY_HOST` | 127.0.0.1 | Bind address |
| `PATHWAY_PORT` | 8025 | Service port |
| `PATHWAY_DB` | data/pathway.sqlite3 | Persistent database location |
| `PATHWAY_PUBLIC_URL` | unset | HTTPS canonical site URL for static build |

### Hosting options

**Static:** connect the repository to a static host such as Cloudflare Pages, set the build command to `npm run build`, and publish `dist`. Redeploy on each push. Local mode is available without an account server. GitHub Pages may be used if the repository's visibility and GitHub plan permit it.

**Full account service:** configure a single Python/container service with the supplied Dockerfile, a persistent volume for `/app/data`, and an HTTPS reverse proxy or managed TLS endpoint. Set `PATHWAY_ORIGIN` to the actual HTTPS website origin and keep the application and API on that same origin. Store development and production databases separately. Back up SQLite using a consistent database backup operation, then protect backups with encryption and restricted access.

```bash
docker build -t pathway .
docker run --rm -p 127.0.0.1:8025:8025 \
  -e PATHWAY_ORIGIN=https://your-domain.example \
  -v pathway-data:/app/data pathway
```

The example presumes a TLS reverse proxy that forwards the configured HTTPS domain to the local container. Render and other persistent-volume hosting providers can deploy from the GitHub repository. Configure the deployment only after selecting and approving the provider. Do not publish student database files, and configure monitoring/backup policies before inviting real students.

## Development and tests

```bash
npm run check
npm test
python -m unittest discover -s tests -p 'test_*.py' -v
npm run build
```

Continuous integration runs the same checks on pushes and pull requests and produces a static-site artifact. See [quality report](docs/QA.md), [implementation checklist](docs/IMPLEMENTATION.md), and [production identity and hosting notes](docs/PRODUCTION.md) for actual verification results and continuing development. No external academic data, student records or live user credentials are used by the tests.

## Contributing

Create a branch from `main`, make focused changes, include tests for calculation or persistence changes, and run the local validation commands before opening a pull request. Keep examples fictional, confirm institutional claims against official sources, and avoid committing credentials, personal records, database files or generated backups.

## Roadmap

- Approved college catalog and articulation data integrations
- Institution-specific prerequisite relationship graph and richer academic calendar
- Managed identity with Google OAuth, account recovery, verified email and audit monitoring
- Managed database migration for multi-instance hosting
- Cross-browser and device testing, accessibility audit and production performance monitoring

## License

No open-source license has been selected. The repository is publicly viewable. Pathway is an independent educational planning tool and is not affiliated with the institutions listed.
