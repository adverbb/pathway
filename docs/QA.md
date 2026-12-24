# Quality and usability report

## Historical baseline

- 19 JavaScript automated tests passed, including exact/prefix/fuzzy search, abbreviations, highlights, keyboard navigation, debounce, grade calculation, transfer classification, migration and page rendering.
- Four Python integration tests passed. These cover registration, authentication, session handling, account-specific record isolation, database persistence, revision conflicts, invalid credentials, cross-origin rejection and blocked access to private files, password-confirmed account deletion, health and PWA resources.
- Actual Chromium browser workflows exercised with fictional data: demo loading, typo search, arrow/Enter selection, assignment grade update (92/100 produced a 92% current course grade), new account registration in an isolated database, new course and requirement creation, persistence across refresh, sign-out restoring the local planner, and demo course deletion followed by undo restoring the course and linked assignment. Dark mode was also visually examined.
- Desktop, 768px tablet and 390px phone viewport inspection. Document scroll width matched client width at both tested responsive viewports, with no horizontal page overflow.
- Google Chrome and Microsoft Edge headless rendering captured and inspected. Safari, Firefox, iOS and Android physical devices were not available for direct testing.
- The local HTTP status of all primary frontend assets was 200.

## Performance measurements

Local HTTP response samples (single sequential run, no network throttling) measured 212.6ms for the landing document, 26.0ms for the planner document, 1.7ms for CSS, 1.2ms for search, 1.0ms for the academic module, 16.7ms for the account module and 3.7ms for the dashboard image. These are local request timings, not Core Web Vitals or Lighthouse scores. No production field measurements were collected. The final static build contains approximately 208 KB of public frontend files, including the dashboard screenshot.

## Refinements

The dashboard was reduced to key metrics, one transfer goal, current course grades, upcoming assignments and a next action. Advanced analytics are expandable. The course list groups by status and semester. The transfer page identifies source/year and verification status. The public landing page uses a real screenshot of a fictional UCLA example and links to a read-only-persistence demo. Mobile navigation, labels, assignment-row wrapping, color and spacing were refined.

## Known limits

Official articulation agreements are not imported automatically. The database service is a single-instance pilot and requires hosting configuration and an operational security review before real-world public usage. Account recovery and verified email, automated reminders, prerequisite dependency graphs, external LMS connections and production monitoring remain future work. The public repository and browser-local website are available. An account backend is still a local pilot.

## Continued verification

- New onboarding form checked in the actual browser: saved UCLA target and current semester, and the semester was automatically prefilled when adding a course.
- With the isolated localhost server stopped, the installed service worker reopened the local planner from cached public resources and displayed the saved UCLA plan with an offline status. Account responses are excluded from the cache.
- SQLite online backup produced an integrity-checked database copy outside version control.
- A synthetic catalog of 10,000 records returned eight fuzzy results for `calclus`. On the local Node runtime, query processing improved from 550.7 ms to 179.0 ms after memoizing repetitive field scores and normalizing the query once. This is a local algorithm benchmark, not browser INP or a production SLA.
- Final modularized planner and official TAG/ADT links were observed in the Chromium browser with no reported browser errors.

## Production foundation verification

- 43 JavaScript and 7 Python integration tests passed. New cases cover academic deadlines, pass equivalence, unresolved repeated coursework, prerequisite timing and projected duplicate credits. The restored backup was changed independently without affecting the original account record.
- Chromium desktop and 390 px previews showed the first-run flow without horizontal overflow. Keyboard activation focused My transcript. A fictional scanned transcript with a missing final grade focused the exact selector and imported three courses after correction.
- Node 24 on this Windows workstation ran 40 measured searches after four warmups using an exact code, prefix, phrase and transposition typo. The 1,212-course catalog measured 10.5 ms p50 and 11.4 ms p95. A synthetic 10,000-row catalog with distinct titles and codes measured 88.7 ms p50 and 123.9 ms p95. These results exclude DOM rendering and the 200 ms debounce.
- A temporary SQLite database and eight distinct authenticated loopback clients completed 320 requests under Python 3.14. The workload was 256 reads and 64 revisioned writes with small JSON payloads, zero failures, 198 requests/sec and 121 ms p95. This short local synthetic test does not establish production capacity.
- The two static build modes passed. The public-compatible build is approximately 13.3 MB including the lazily loaded PDF and OCR assets. Production field targets remain LCP <=2.5 s, INP <=200 ms and CLS <=0.1. Production field measurements and independent accessibility certification remain open.
- The four pinned npm packages passed file integrity verification. A point-in-time OSV query returned no known advisories for those exact package versions. The scan does not fully enumerate bundled native libraries. CI verifies file integrity and the weekly workflow repeats the query. [OSV](https://osv.dev/)
