# Production identity and deployment decision

Pathway currently provides a functional local planner and a separately tested Python/SQLite pilot account service. The pilot supports password registration, sign-in, logout, private records, session expiry, account deletion, sync and data export. It is not a replacement for a managed, verified identity provider.

## Recommended next integration

Use Supabase Auth or another approved OpenID Connect provider for Google sign-in, email verification, password recovery and account linking. A production migration should:

1. Create separate development and production provider projects with the owner's approval.
2. Register exact HTTPS callback and logout routes. Configure Google OAuth in the provider console using the owner's OAuth credentials.
3. Use the official provider SDK for sign-in, OAuth cancellation/error handling, confirmation and recovery. Keep public client identifiers separate from backend secrets.
4. Verify provider identity server-side on every authenticated exchange. Store a stable provider subject against the account, not an email as an authorization key.
5. Associate academic records with that authenticated subject. Apply row-level security or equivalent server-side ownership enforcement when migrating to a managed relational database.
6. Preserve local student records through explicit import. Pilot users should verify a new account and transfer their exported records; never migrate existing password hashes to another provider without a documented, supported migration procedure.
7. Test two-user isolation, account linking, duplicate email, expired sessions, canceled OAuth, password recovery, verified email and account deletion in the real provider environment.

No Google credentials or external account provider have been activated. The integration cannot be validated until the owner supplies approved provider access.

## Hosting and operations

For a local-first public demo, static hosting is sufficient. Accounts need a same-origin HTTPS API and persistent storage. Configure a separate database per environment, secure gateway, backup retention, a health check on /api/health, and monitoring that omits credentials and student content. The provided SQLite backup script uses the online backup API and integrity verification:

```bash
python scripts/backup.py data/pathway.sqlite3 backups/pathway-YYYY-MM-DD.sqlite3
```

Store encrypted backups outside the repository and test restoring to an isolated database. To restore, stop the service, preserve the current database, select a checked backup, configure PATHWAY_DB to the restored copy, and verify account isolation and records before resuming service. Do not overwrite a running database.

Before real student accounts are enabled, select a managed identity provider, approve hosting and privacy controls, perform accessibility/security review, and test operational recovery. Deploy each verified Git commit through the hosting provider; rollback to a known-good commit when necessary, with backward-compatible schema changes and tested backups.

## Capacity and monthly cost model

Reference architecture is a CDN-served local-first client, same-origin API, managed Postgres with connection pooling, verified identity and daily encrypted backups. Transcript OCR runs in the browser. Separate staging and production data. Allow only fixed event names and timings in telemetry. Set an initial 24-hour recovery point and four-hour recovery time objective, then exercise both before accepting institutional records.

Planning assumptions per active account per month are 10 visits, 30 writes and 80 API reads. Estimate 50 KiB of sustained database storage and 3 MiB of delivered assets/API traffic per active account. Peak API traffic is modeled at 10 times the monthly average across a 30-day month, with a separate burst test before growth. Stored accounts can outnumber active accounts, so actual storage depends on retention. Vendor charges are illustrative USD monthly planning ranges, with no commitments made.

| Active accounts | API operations/month | Approx. peak requests/sec | Student storage | Delivery | Planning range |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 110,000 | 0.4 | 0.05 GiB | 3 GiB | $35–$100 |
| 10,000 | 1.1M | 4.2 | 0.48 GiB | 29 GiB | $50–$200 |
| 100,000 | 11M | 42 | 4.8 GiB | 293 GiB | $200–$900 |
| 500,000 | 55M | 212 | 23.8 GiB | 1.43 TiB | $1,700–$5,000 |

The low-volume baseline assumes a $25 managed plan plus staging compute and a budget for gateway/monitoring. At 500,000 MAU, the published $0.00325 per user above 100,000 alone would add $1,300. Ranges include planning allowances for compute, storage, backups, egress and monitoring. They exclude personnel, institutional support, taxes, legal review and licensed data. They are neither quotes nor tested capacity claims. [Supabase plan pricing](https://supabase.com/pricing) · [Supabase MAU billing](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users) · [Cloudflare developer pricing](https://www.cloudflare.com/plans/developer-platform-pricing/)

For an institutional deployment, have the institution and qualified counsel determine the permitted purpose, oversight, deletion/retention obligations and data sharing terms before transferring education records. The privacy page is an informational draft. [U.S. Department of Education guidance](https://studentprivacy.ed.gov/privacy-and-data-sharing)

The current pilot has bounded in-memory rate limiting and fixed-route request logs. Verify TLS at the approved reverse proxy and encryption on the storage volume and backups. Use a shared gateway limiter before horizontally scaling. Limit logs to route category, method and status and set a documented retention period. Check readiness with /api/health; restore to a separate database and run account-isolation tests before routing traffic to it.
