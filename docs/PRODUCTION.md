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
