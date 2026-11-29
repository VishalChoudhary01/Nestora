# Deployment and Operations

## Target topology
- Web: Next.js TypeScript app on Vercel.
- Database: managed PostgreSQL with serverless connection pooling.
- Migrations: dedicated CI/CD migration job using appropriate direct connection.
- Queue: managed Redis.
- Worker: separate long-running TypeScript process/host.
- Storage: private S3-compatible object storage.
- Integrations: Razorpay, SMS/OTP, transactional email.
- Observability: Sentry, structured logs, metrics, alerts.

## Environments
Keep local, staging, and production databases, Redis queues, storage buckets, payment keys/webhook secrets, SMS/email credentials, and access policies isolated. Never copy production personal data into staging without approved sanitization.

## CI/CD
1. Install pinned package manager with frozen lockfile.
2. Run formatting, ESLint, TypeScript checks, unit/integration tests.
3. Validate Prisma schema and migrations.
4. Build web and worker.
5. Apply additive migrations in a dedicated step.
6. Deploy worker/web in backward-compatible order.
7. Run smoke and E2E checks.
8. Monitor API errors, queue lag, webhook processing, and DB saturation.

Do not run migrations at every app instance startup.

## Operations
Automated encrypted backups and point-in-time recovery where supported; regular restore drills; connection pool sizing; slow-query/index monitoring; worker graceful shutdown, bounded concurrency, retries, dead-letter handling, and replay policy.

## Observability
Correlate request/job IDs, use-case, organization context where safe, and idempotency IDs. Never log passwords, OTPs, session tokens, payment secrets, identity documents, or unnecessary personal data. Alert on API latency/errors, pool saturation, queue age, repeated failures, invoice gaps, webhook failures, and reconciliation drift.

## Launch readiness
Prove backup restoration, migration recovery, queue retry, payment reconciliation, session revocation, cross-org isolation, and incident escalation. Document production access and emergency secret rotation.
