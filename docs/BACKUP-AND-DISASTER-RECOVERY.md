# Nestora — Backup and Disaster Recovery

**Status:** Target architecture and operational recovery specification  
**Product:** Nestora — India-first rental property management SaaS with an integrated rental marketplace  
**Application:** Next.js App Router · TypeScript strict · modular monolith  
**Durable data:** PostgreSQL + Prisma, private S3-compatible object storage, provider-side financial records  
**Asynchronous processing:** PostgreSQL inbox/outbox and job-operation records, Redis-backed queue, separate TypeScript worker  
**Initial market:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, ARCHITECTURE, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, DEPLOYMENT, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, FINANCIAL-DOMAIN, FILE-STORAGE, AUDIT-LOGGING, DATA-LIFECYCLE, SECURITY, OBSERVABILITY, INCIDENT-RUNBOOKS, TESTING

> This document defines the recovery design and procedures to implement. It is not evidence that backup jobs, replicas, PITR, immutable archives, or restore drills are already configured. RPO/RTO values, provider capabilities, backup locations, retention and contractual commitments must be approved and tested before production.

---

## 1. Purpose

Nestora must be able to recover from infrastructure failure, accidental deletion, database corruption, region outages, credential compromise, ransomware, operator mistakes and application defects without silently losing business history or corrupting financial state.

A successful recovery is not merely “the website loads again.” It must also prove that:
- organization and user boundaries remain intact;
- property, tenant, tenancy and agreement history is consistent;
- invoices, payments, allocations, refunds, deposits and ledger postings remain correct;
- provider-confirmed payments and refunds are reconciled against external evidence;
- webhook inboxes, outbox records and idempotency identities are not replayed unsafely;
- object metadata and object bytes match;
- audit integrity and legal holds are preserved;
- deleted personal data is not reintroduced by an older backup;
- sessions, credentials and signed access capabilities are safe;
- recurring billing and background jobs resume without duplicates.

This document defines backup coverage, recovery objectives, restore ordering, isolation, reconciliation gates, failure scenarios, operational roles and drills.

## 2. Core recovery principles

1. **PostgreSQL is the durable application source of truth.** Domain records, financial records, audit events, inbox/outbox and durable job-operation state must be backed up and recoverable.
2. **Redis is not the only copy of work.** Queue messages can be rebuilt or republished from durable PostgreSQL state. A Redis snapshot alone is not sufficient proof that pending business work is safe.
3. **Object storage has its own lifecycle.** Database backups do not protect file bytes; object versions, metadata, keys, derivatives and deletion state require separate recovery controls.
4. **External providers are independent systems of record for their own effects.** Razorpay payment/refund status, SMS/email sends, and storage operations cannot be rewound by restoring Nestora's database.
5. **A database restore can rewind business state but cannot rewind the outside world.** Provider reconciliation and compensating actions are required when external actions happened after the restore point.
6. **Restore in isolation first.** Do not expose a restored system to users or resume workers until security, schema, data, financial and deletion checks pass.
7. **Preserve idempotency identities.** Do not reset payment/order/refund/webhook/outbox identifiers during recovery.
8. **Keep evidence.** Record recovery approval, source backup, target time, operator, validation, external reconciliation and release decision.
9. **Apply post-backup deletion and legal-hold decisions.** A restore must not resurrect data erased or restricted after the backup timestamp.
10. **Prefer forward recovery.** Use verified replay, repair, reversal or compensating records instead of blindly rolling back externally visible effects.
11. **Backups must be encrypted and access-restricted.** A backup can contain every tenant's data and credentials; it is a high-value sensitive system.
12. **A backup is not proven until it has been restored and validated.**

## 3. Recovery scope and system inventory

| System | Durable responsibility | Backup/recovery method | Critical note |
|---|---|---|---|
| PostgreSQL | Users, organizations, property/rental domain, finance, audit, inbox/outbox, idempotency and durable job state | Managed automated backups, WAL/PITR where supported, logical exports for selected portability needs | Primary recovery anchor |
| PostgreSQL schema/migrations | Schema and migration history | Version-controlled migrations, tagged release and deployment artifacts | Restore schema and code compatibility together |
| Redis | Queue transport, cache, short-lived rate-limit/session-independent transient data | Persistence/snapshots if justified; rebuild queue from DB | Never make Redis the only durable record |
| S3-compatible object storage | Original files, agreement versions, identity documents, exports and derivatives | Versioning, replication/backup, retention and integrity manifests | Database row alone does not restore bytes |
| Audit archive | Signed/tamper-evident audit batches and manifests | Separate immutable/WORM-capable storage and independent backup | Preserve signing keys/verification material |
| Secrets/KMS | Database, gateway, storage, signing and application secrets | Provider-managed key recovery, versioning and controlled escrow/rotation procedures | Never put plaintext secrets in backups or Git |
| Payment provider | External orders, captures, refunds, settlement reports | Provider APIs/reports, authenticated webhooks and reconciliation exports | External money state cannot be restored from DB |
| Email/SMS providers | Message acceptance/delivery metadata | Provider status/callback query where supported; local notification records | Sent messages cannot be unsent |
| Vercel/web deployment | Stateless application build and configuration reference | Source control, lockfile, release tag, deployment metadata and environment config recovery | Rebuild/redeploy; do not back up build output as business data |
| Worker runtime | Job code and deployment | Versioned source/release artifact and configuration | Re-deploy only after durable queue state is safe |
| Observability/Sentry | Logs, traces, metrics and incidents | Vendor retention/export policy and incident evidence preservation | Diagnostic telemetry is not business truth |
| Search/read models | Search index, cached marketplace/read data | Rebuild from authoritative database and source media | Re-index only after restore validation |

Maintain an up-to-date system inventory with provider, account/project, region, data owner, backup method, retention, encryption, restore owner and tested recovery procedure.

## 4. Recovery objectives: RPO and RTO

### 4.1 Definitions

- **RPO (Recovery Point Objective):** maximum tolerable amount of data loss measured in time between the last recoverable point and the incident.
- **RTO (Recovery Time Objective):** maximum target time to restore a service to the agreed usable state after a qualifying incident.
- **Restore point:** specific timestamp or backup/WAL position selected for recovery.
- **Recovery validation:** evidence that restored data and service behavior meet acceptance criteria.
- **Business service recovery:** service is available and safe for users, not merely that infrastructure is running.

Set RPO/RTO per service and data class. One platform-wide number is misleading because database transactions, Redis messages, object storage, gateway transactions and audit archives have different failure semantics.

### 4.2 Initial planning tiers — proposed, not an SLA

The values below are discussion targets for capacity/cost planning. They are **not approved production commitments** and must be validated against the selected managed database, storage, queue and deployment providers.

| Tier | Service/data | Proposed RPO target | Proposed RTO target | Approval |
|---|---|---:|---:|---|
| Tier 0 | Financial ledger, payment/receipt evidence, tenancy and ownership integrity | Near-zero logical loss for committed DB transactions; infrastructure recovery target to be established by PITR/WAL design | 4 hours planning target | Finance + engineering + owner |
| Tier 1 | Core PostgreSQL application data, authentication and organization state | 5 minutes planning target | 4 hours planning target | Engineering + product |
| Tier 2 | Private object files and agreement versions | 15 minutes planning target for acknowledged uploads; exact target depends on replication/versioning mode | 8 hours planning target | Security + operations |
| Tier 3 | Marketplace search/read models and caches | Rebuildable from source; bounded freshness lag | 24 hours planning target | Product + engineering |
| Tier 4 | Redis queue transport and transient caches | No independent business-data RPO; restore or rebuild pending work from PostgreSQL | 4 hours planning target for worker throughput | Engineering + operations |
| Tier 5 | Analytics and non-critical telemetry | Provider-specific; may accept a larger loss window | 72 hours planning target | Product + operations |

### 4.3 RPO caveats

- PostgreSQL asynchronous replicas may lag; failover to a replica can lose recent acknowledged writes depending on provider guarantees.
- PITR granularity depends on WAL archiving/provider configuration and retention.
- Object upload acknowledgment must be defined: upload success is not final until object checksum/size and metadata are verified and the database state is committed.
- Cross-region replication can be asynchronous and may lag.
- Provider-side payment records can be queried/reconciled even if the matching Nestora commit is lost, but that recovery is operational work, not a zero-loss guarantee.
- Redis queue loss is acceptable only when every required job is reconstructible from durable database state.
- Backup cadence and replication do not by themselves guarantee a particular RPO.

### 4.4 RTO caveats

RTO includes incident declaration, access approval, provider recovery, restore time, migration compatibility, integrity checks, provider reconciliation, cache/index rebuild and controlled release. Document measured restore duration, not only vendor estimates.

## 5. Backup strategy

### 5.1 PostgreSQL

Use a managed PostgreSQL service with:
- automated full/base backups according to approved provider capabilities;
- continuous WAL archiving/PITR if supported by the selected plan;
- encrypted backups and transport;
- geographically separate recovery copies where the threat model and legal/data-location requirements permit;
- retention appropriate to data class, legal obligations and cost;
- restore to a separate isolated database for drills;
- alerting on failed backup, stale restore point and WAL/PITR gaps;
- controlled database credentials and separate backup-administration roles.

Recommended design:
- provider-managed automated snapshots as the baseline;
- PITR/WAL archive for granular recovery;
- periodic independent logical exports for selected critical schemas/configuration where portability justifies them;
- periodic integrity/restore verification.

Do not assume a logical `pg_dump` alone is sufficient for production recovery. It may be useful for portability and selected exports but does not provide the same recovery characteristics as a tested base backup plus WAL/PITR.

### 5.2 Backup contents

Include and validate at least:
- users, credentials metadata, sessions/revocation state and verification challenges according to security policy;
- organizations, memberships, roles, permission assignments and platform admin grants;
- properties, units, listings, applications, tenants, occupants, tenancies and agreements metadata;
- invoice snapshots, payment attempts, provider references, allocations, refunds, deposits, financial adjustments, ledger transactions and entries;
- gateway webhook inbox and processing records;
- idempotency records required to prevent duplicate financial effects;
- outbox events, durable job-operation state, schedules and reconciliation cases;
- audit journal and archive manifests;
- file asset metadata, object references, processing states and retention/legal-hold state;
- notification intents/delivery state/preferences;
- migration history and critical database configuration references.

Do not include live plaintext secrets, raw OTPs, raw session tokens, payment-card information or provider credentials. Where encrypted sensitive data must be backed up, ensure the required decryption key recovery is separately governed and tested.

### 5.3 PostgreSQL consistency and PITR

A PostgreSQL restore must yield a transactionally consistent database state. When selecting a point in time:
- use a timestamp/LSN that maps to the provider's supported recovery interface;
- record the selected restore point and timezone;
- identify migrations/code deployed around that point;
- identify external events occurring after that point;
- compare the restore point against payment/provider, object-storage, audit archive and deletion ledgers;
- treat all side effects after the point as potentially still executed externally.

PITR replays database changes up to the selected point. It does not automatically restore an object deleted in S3, reverse a Razorpay capture, unsend an SMS, or undo an email.

## 6. Object storage backup and recovery

FILE-STORAGE.md defines private object storage and file lifecycle. Production recovery must protect both object bytes and their metadata.

Controls:
- enable bucket versioning where supported and approved;
- use object replication/backup to a separate failure domain where justified;
- encrypt objects and replication channels;
- protect version deletion and lifecycle configuration with separate privileges;
- prevent public ACLs and accidental bucket exposure;
- include multipart uploads and abandoned temporary objects in cleanup/recovery policy;
- preserve checksums, byte length, version IDs, storage key, content classification and owner references;
- back up object metadata and relevant manifests;
- include generated previews, thumbnails and agreement versions according to category policy;
- test restore of a file and verification against the database metadata/checksum.

### 6.1 Versioning is not sufficient by itself

Object versioning may permit recovery from accidental overwrite/deletion, but:
- lifecycle rules can expire old versions;
- privileged users can remove versions;
- replication may be delayed;
- encrypted objects may be unrecoverable if keys are lost;
- object lock/immutability may conflict with deletion obligations;
- restoring an object does not necessarily restore database ownership/permission state.

The object strategy must define how versioning, retention, legal holds, lifecycle expiry and erasure obligations interact.

### 6.2 Object recovery validation

For each selected object:
1. resolve its database asset record;
2. check organization/resource association and current hold/deletion state;
3. retrieve the expected object version or recovery copy;
4. verify checksum, size and content type;
5. restore into a quarantine/private key if content safety is uncertain;
6. re-run malware/content validation when appropriate;
7. verify metadata references;
8. only then mark it available to authorized users.

Never restore a deleted tenant document or public image solely because an old object version exists.

## 7. Redis and background queue recovery

The durable source of pending work is PostgreSQL:
- outbox/inbox records;
- durable job-operation records;
- schedule/run records;
- idempotency identities;
- domain state and reconciliation cases.

Redis provides delivery/transport, not the only record that a job should run.

### 7.1 Redis backup

Redis persistence/snapshots may shorten queue rebuild time and preserve non-derivable operational state where specifically required. They are supplementary.

Do not depend on Redis snapshots as the sole recovery mechanism for:
- recurring invoice generation;
- payment/refund processing;
- verified webhook processing;
- provider reconciliation;
- retention/deletion jobs;
- legal-hold propagation;
- document scanning and export generation.

### 7.2 Rebuild queue

After a Redis loss:
1. restore or provision an empty/clean queue namespace;
2. keep business mutation workers paused;
3. verify PostgreSQL outbox/inbox/job-operation tables;
4. identify pending, leased, retryable, unknown and dead-lettered work;
5. discard stale transient cache/session-independent data as appropriate;
6. republish eligible jobs using original stable job/event IDs and idempotency keys;
7. re-evaluate expiry, cancellation, hold and authorization rules;
8. rate-limit queue reconstruction and use priority/fairness rules;
9. start read-only/non-financial workers first if safe;
10. enable financial mutation workers only after payment and ledger recovery gates pass.

Do not blindly restore old Redis messages and also republish the same PostgreSQL outbox jobs without deduplication. This can create duplicate execution attempts.

### 7.3 Redis data that is intentionally ephemeral

Caches, rate-limit counters and presence data may be rebuilt or reset only with a documented security consequence. Resetting OTP abuse counters or payment rate limits during an incident can make abuse easier. Apply conservative temporary controls and review affected authentication/security limits before reopening traffic.

## 8. Application, code and configuration recovery

The web runtime is intended to be stateless. Recover application code and configuration separately from business data.

Maintain:
- source code and reviewed migration history in Git;
- immutable release tags/commit SHAs;
- pinned dependency lockfile;
- build/deployment artifact or reproducible build inputs;
- infrastructure configuration as code where practical;
- environment variable names, ownership, rotation and environment scope (never plaintext values in docs);
- Vercel project/alias/domain and deployment metadata;
- worker release identity and compatibility with database schema;
- DNS, TLS and registrar recovery contacts;
- provider account ownership and break-glass procedures.

### 8.1 Secrets and keys

Secrets are not ordinary backup files.

- Use the secrets manager/KMS/provider-controlled key management.
- Maintain key version, owner, rotation and recovery procedures.
- Ensure authorized recovery personnel can restore decryption/signing ability without exposing plaintext secrets broadly.
- Keep backup encryption keys separate from the backups they protect.
- Protect audit archive signing keys and historical verification public keys.
- Rotate potentially compromised database, storage, provider, webhook and application secrets before restoring public traffic.
- Never copy production secrets into staging or developer machines during recovery.

A backup that cannot be decrypted is unusable. A backup whose keys are exposed can become a breach. Test both access and separation.

## 9. Backup security and access governance

Minimum controls:
- encryption in transit and at rest;
- separate production and non-production backup namespaces/accounts;
- least-privilege backup, restore and delete roles;
- MFA/step-up for destructive backup operations;
- independent approval for bulk backup deletion or key destruction;
- access logs for listing, retrieving, restoring, exporting and deleting backups;
- no public backup buckets or anonymous database snapshots;
- separate credentials for backup automation and application runtime;
- immutable/WORM controls where approved for ransomware resistance;
- alerting on unusual backup downloads, policy edits, lifecycle changes and mass deletion;
- documented provider support escalation and ownership.

A backup operator must not automatically gain normal application access to all customer data. Restore work should occur in an isolated environment with restricted access and an auditable incident/ticket.

## 10. Recovery point selection and restore safety

### 10.1 Choosing a point in time

Do not choose “the latest backup” automatically. The latest point may contain corruption, malicious changes or an accidental deletion.

The incident commander and database/recovery lead must:
- establish incident start and likely corruption/compromise window;
- identify earliest known bad transaction/event;
- identify latest verified-good point;
- evaluate data written after that point;
- record the chosen timestamp/LSN and rationale;
- preserve the pre-restore snapshot and original evidence;
- identify all external side effects after the target point.

For malicious deletion or ransomware, use a known-good point before the destructive activity, after validating the compromise did not begin earlier.

### 10.2 Isolated restore

Restore into a private, isolated environment:
- no public web ingress;
- no customer traffic;
- payment gateways, SMS/email, webhooks and storage writes disabled or pointed to sandbox/read-only reconciliation tools;
- workers paused;
- scheduled billing/maintenance/retention jobs disabled;
- outbound notifications disabled;
- separate secrets and access controls;
- audit/recovery actions captured externally or in a recovery log.

Never allow a restored production snapshot to start recurring rent generation, payment/refund requests, or notification delivery before duplicate-effect analysis.

## 11. Standard disaster recovery sequence

```text
DETECT / REPORT
      |
      v
DECLARE INCIDENT + ASSIGN COMMAND
      |
      v
CONTAIN + PRESERVE EVIDENCE
      |
      v
SELECT VERIFIED RESTORE POINT
      |
      v
RESTORE DATABASE / OBJECTS / CONFIG IN ISOLATION
      |
      v
VERIFY SCHEMA + INTEGRITY + SECURITY
      |
      v
REPLAY DELETION TOMBSTONES + LEGAL HOLDS
      |
      v
RECONCILE PROVIDERS + FINANCIAL HISTORY
      |
      v
REBUILD REDIS QUEUE + READ MODELS
      |
      v
CONTROLLED WORKER / WEB TRAFFIC RELEASE
      |
      v
MONITOR + CLOSE INCIDENT + POSTMORTEM
```

### 11.1 Phase checklist

**A. Declare**
- assign incident commander, technical lead, finance/reconciliation lead and communications owner;
- classify severity and affected services/tenants;
- notify internal stakeholders and providers as required;
- create an incident ID and recovery timeline.

**B. Contain**
- stop writes where necessary;
- pause webhooks/worker consumers that could mutate affected state;
- disable recurring schedules and external sends;
- revoke compromised credentials;
- preserve logs, snapshots, provider references and audit evidence;
- do not delete the source system or evidence.

**C. Restore**
- select and document the recovery point;
- restore PostgreSQL into isolated environment;
- restore required object versions and audit archive references;
- deploy a code version compatible with the restored schema;
- apply only reviewed migrations needed for the selected release;
- keep external effects disabled.

**D. Validate**
- run database constraints and invariant queries;
- validate organization isolation and role/membership consistency;
- verify financial journals and payment/provider references;
- verify object checksums and metadata;
- verify audit archive signatures and missing time ranges;
- reapply deletion tombstones and legal holds;
- validate user/session/credential safety.

**E. Reconcile**
- query trusted provider state over the restore gap;
- match payment captures, refunds, settlement items and local records;
- identify provider operations whose local rows were lost;
- recover missing events using original provider references and idempotency identities;
- use reversal/adjustment or compensation only when supported by verified external state;
- do not recreate a provider charge to “fix” a missing local payment record.

**F. Reopen**
- rebuild Redis and derived read models;
- re-enable safe read-only services;
- gradually enable non-financial workers;
- enable payment/refund/financial workers only after finance sign-off;
- enable scheduled billing only after due-run and duplicate-invoice checks;
- re-enable provider callbacks/traffic with durable inbox and idempotent processing;
- monitor backlog, errors, balances and provider drift.

**G. Close**
- record actual RPO/RTO and recovery gaps;
- communicate confirmed impact and remaining uncertainty;
- preserve evidence and incident approvals;
- complete root-cause analysis and corrective actions;
- update runbooks, tests and architecture decisions.

## 12. Financial recovery and ledger integrity

Financial recovery is the highest-risk part of restoring Nestora.

A database snapshot may omit a payment that the gateway already captured, include a refund that was later rejected, or restore a payment before its allocation/ledger posting. External money movement cannot be undone by restoring PostgreSQL.

### 12.1 Required financial freeze

Until reconciliation is complete:
- do not issue new payment orders for affected attempts;
- do not replay financial mutation workers indiscriminately;
- do not generate invoices for periods with uncertain prior schedule execution;
- do not issue refunds from restored stale state;
- do not let tenants pay the same outstanding invoice again solely because a local confirmation is missing;
- use read-only or maintenance messaging for uncertain balances;
- route ambiguous cases to reconciliation review.

### 12.2 Payment recovery procedure

For each affected payment attempt:
1. identify internal attempt ID and original idempotency key;
2. identify provider order/payment references;
3. query the trusted provider account/API/report for actual capture/authorization/refund status;
4. compare event timestamp with restore point;
5. inspect verified webhook inbox, provider callback history and settlement reports;
6. determine whether local payment, allocation, receipt and ledger entries exist;
7. reconstruct the missing local state using the original reference and idempotent use case only after provider evidence is verified;
8. ensure payment amount/currency/order/account match;
9. create the appropriate audit and outbox events;
10. reconcile any duplicate, excess, reversed or unmatched effect through the approved financial workflow.

### 12.3 Ledger recovery

- Validate every posted journal is balanced according to the currency/precision rules.
- Verify every payment/refund/deposit source reference has the expected journal relationship.
- Verify no duplicate source posting exists.
- Compare invoice balances with payment allocations and credit/adjustment records.
- Compare deposit liability balances with deposit transactions.
- Preserve immutable posted journals; do not rewrite them to match a preferred snapshot.
- Use authorized reversal and replacement postings for corrections.
- Recompute projections/balances from authoritative entries when the documented ledger model permits.
- Require finance approval before lifting the financial freeze.

### 12.4 Recurring rent/invoice generation

After restore:
- inspect the recurring schedule run ledger and deterministic occurrence IDs;
- establish the last fully committed schedule occurrence;
- compare invoice uniqueness constraints and generated invoices;
- verify that any run after the restore point did not create external notices or payment requests;
- resume with the original schedule occurrence key and idempotency identity;
- ensure one invoice exists per defined tenancy/period/charge rule;
- avoid recreating voided/adjusted historical invoices.

## 13. Webhook, inbox/outbox and idempotency recovery

- Preserve payment/provider webhook event IDs and unique constraints.
- Do not clear webhook deduplication records to make events replay.
- Compare provider event history with the restored inbox by provider/account/event ID.
- Re-ingest missing verified events using their original provider identity.
- Replay only events that are not already applied, and re-check current aggregate state.
- Preserve outbox event IDs and event versions.
- Rebuild queue delivery from unpublished/eligible durable rows.
- Treat unknown processing status as a reconciliation case, not automatic permission to repeat the external action.
- Reconcile idempotency records with the domain resource they protect; never regenerate a key for the same financial command.
- Ensure event consumers are version-compatible with the restored database and deployed code.
- Audit replay and recovery decisions.

Redis locks, leases and queue job IDs are not substitutes for PostgreSQL idempotency constraints.

## 14. Session, authentication and authorization recovery

After restoring an older database:
- assume sessions created/revoked after the restore point may be missing or stale;
- compare with security/identity event evidence where available;
- rotate the global session signing/pepper keys only through a planned secret procedure;
- revoke active sessions broadly when safe reconciliation is impossible;
- require re-authentication for high-risk user/platform accounts;
- revalidate phone/email/verification status for sensitive actions;
- ensure disabled/suspended accounts remain disabled;
- verify platform admin grants, membership status and role changes against audit evidence;
- preserve support-grant expiry/revocation decisions made after the restore point;
- invalidate frontend and server caches for private data;
- never revive a session or access token from a backup as valid merely because it exists in the restored table.

A restored old password hash may still be cryptographically valid, but security decisions made after the restore point (password reset, credential compromise, account suspension) must be reapplied before public access.

## 15. Audit archive and evidence recovery

- Restore primary audit rows and independent archive manifests.
- Verify signatures, hash roots, event counts and time ranges.
- Identify audit events after the chosen database restore point from the independent archive.
- Reconcile/append missing evidence using the approved recovery process; never silently edit historical events.
- Preserve incident evidence outside the system being recovered.
- Record who accessed backup data, what was restored, which recovery point was used, and which validation queries ran.
- Reapply audit retention/legal holds recorded after the database backup.
- Do not destroy the only archive/signing material during a key rotation.

If archive verification fails, treat it as a security incident. Do not claim the restored audit history is complete until the gap is understood and documented.

## 16. Data deletion, legal holds and backup tombstones

DATA-LIFECYCLE.md requires a restore to avoid reintroducing data deleted or restricted after a backup timestamp.

Maintain durable lifecycle records that can be replayed after restore:
- account/organization closure decision;
- data subject request ID and approved disposition;
- per-category deletion/anonymization manifest;
- object/file deletion tombstones;
- legal hold creation, scope expansion and release;
- session/credential revocation decisions;
- export expiry and signed-access revocation;
- processor deletion instructions/acknowledgments.

The deletion/hold ledger must be recoverable independently of the snapshot being restored, or replicated to a separately protected system with its own restore process.

After restoring an older snapshot:
1. load all later tombstones and hold changes;
2. identify restored rows/objects in scope;
3. reapply access restrictions immediately;
4. schedule deletion/anonymization tasks idempotently;
5. propagate to storage, indexes, caches and processors;
6. verify no stale private/public URL can retrieve a deleted object;
7. record the replay outcome and exceptions.

Never let an older backup overrule a newer legal hold or completed deletion decision.

## 17. Search indexes, caches and derived data

Search/read models should be rebuildable from PostgreSQL and approved source data:
- recreate listing index from published, currently eligible listings only;
- exclude archived, suspended, private and deleted records;
- rebuild organization-scoped dashboards and materialized projections;
- invalidate TanStack Query/private frontend caches via session/workspace version changes;
- clear stale CDN/public media references after publication or deletion changes;
- regenerate only permitted document/media derivatives;
- ensure notification and email queues do not resend stale events;
- verify aggregate/report results against authoritative domain records.

Rebuilding a search index must not convert a private property/tenant record into a public listing. Publication is an explicit domain state and permission boundary.

## 18. Provider and external system reconciliation

Maintain provider-specific recovery contacts and safe reconciliation procedures.

| Provider/system | Recovery evidence | Reconciliation action |
|---|---|---|
| Razorpay | Orders, payments, refunds, settlement reports, webhook events | Match to internal payment attempts, allocations, refunds and ledger; open exceptions for unknowns |
| S3-compatible storage | Object versions, inventory, checksums, version IDs, replication status | Match object metadata and current retention/hold state; restore only authorized files |
| Redis | Queue status/snapshot where available | Rebuild eligible work from PostgreSQL; dedupe against durable job IDs |
| SMS/email | Message IDs, callback/status query where provider offers it | Reconcile delivery metadata; do not resend ambiguous OTP/critical message without safe policy |
| DNS/domain/TLS | Registrar records, DNS zone/config and certificate provider | Restore authoritative records and validate TLS/domain ownership |
| Vercel | Deployment metadata, release SHA, project settings | Redeploy known-good code with approved environment variables |
| KMS/secrets manager | Key versions, audit log, recovery contacts | Restore authorized key access or rotate; verify decryption before exposing service |
| Observability | Alert history, logs, traces, incident timeline | Preserve evidence and connect recovery IDs to original incident |

Provider reports may arrive late or use different timezones/settlement dates. Preserve raw provider reference and report checksum in restricted evidence storage; parse into normalized reconciliation records.

## 19. Disaster scenarios and runbooks

### Scenario A — Accidental database deletion or destructive migration
1. Stop writes and migration/application deployments.
2. Preserve current database/snapshot and deployment logs as evidence.
3. Identify table/tenant/time scope and earliest destructive change.
4. Select a PITR target immediately before the unwanted change where feasible.
5. Restore to isolated environment.
6. Replay legitimate post-point events from durable outbox/provider records after deduplication.
7. Reapply deletion tombstones and holds.
8. Validate constraints, ledger, organization isolation and application compatibility.
9. Promote only after approval and reconciliation.

Do not attempt ad-hoc row reconstruction in production before identifying foreign keys, financial effects, audit history and dependent files.

### Scenario B — Database corruption or unavailable primary
1. Declare incident and confirm provider status.
2. Stop traffic/worker writes if they could deepen corruption.
3. Determine whether replica failover is safe and what data loss it may imply.
4. If failover is not safe, restore PITR into a new primary.
5. Validate schema, WAL recovery, indexes and constraints.
6. Reconcile provider events and outbox/inbox.
7. Switch connection configuration under controlled change.
8. monitor replication, latency and data integrity.

### Scenario C — Ransomware or compromised infrastructure credentials
1. Isolate affected workloads and revoke compromised credentials.
2. Preserve forensic evidence and immutable backup references.
3. Identify first compromise time, not only encryption time.
4. select a verified clean restore point.
5. rotate database, storage, gateway, webhook and deployment credentials/keys as required.
6. rebuild clean infrastructure from reviewed code/configuration.
7. restore data into isolated environment and scan/validate.
8. reconcile external financial state.
9. re-open gradually with heightened monitoring.

A backup can itself be compromised if credentials or delete permissions are shared with the production workload. Test isolation of backup administration.

### Scenario D — Region or cloud provider outage
1. Confirm expected outage scope and provider status.
2. Activate approved secondary region/account when available.
3. Confirm data replication lag and selected recovery point.
4. Restore DNS/domain and application routing.
5. validate database, storage, KMS and payment provider connectivity.
6. apply regional configuration/secrets under change control.
7. route traffic gradually and monitor.
8. plan controlled failback; do not fail back blindly if the secondary has accepted writes.

### Scenario E — Redis loss or queue corruption
1. Pause workers and scheduled dispatch.
2. Preserve available queue evidence if useful.
3. provision a clean Redis namespace.
4. inspect durable PostgreSQL outbox, inbox, job ledger and leases.
5. reconstruct eligible jobs with stable identities.
6. prevent duplicate delivery of jobs that may already have executed.
7. enable worker groups gradually.
8. verify queue age and domain outcomes.

### Scenario F — Object storage loss or accidental version deletion
1. Disable upload/delete operations affecting the impacted bucket.
2. preserve bucket inventory, access logs and version metadata.
3. identify affected object keys, versions, legal holds and current deletion state.
4. restore from replica/version/backup into quarantine or recovery prefix.
5. verify checksum, size, content and database relationship.
6. re-run malware scan/content checks where appropriate.
7. restore permissions and availability only after authorization checks.
8. record missing/unrecoverable objects and notify affected owners according to policy.

### Scenario G — Audit archive/key loss
1. stop destructive retention of affected audit periods;
2. preserve remaining PostgreSQL audit rows/manifests;
3. revoke compromised signing/backup credentials;
4. recover historical verification keys or establish a controlled new key version;
5. verify archive backups and signatures;
6. record gaps and uncertainty;
7. escalate to security/legal owner before claiming completeness.

### Scenario H — Bad application release or schema incompatibility
1. stop rollout and identify affected release/migration;
2. determine if code rollback is compatible with the current schema;
3. use expand/contract and forward-fix rules from DATABASE-MIGRATIONS.md;
4. do not restore the entire database just to reverse a code release unless data corruption requires it;
5. restore/redeploy compatible code;
6. verify payment/webhook/worker event compatibility;
7. monitor and close after acceptance tests.

## 20. Recovery roles and approval

Define named on-call roles; one person may cover multiple roles initially, but high-risk approval separation must remain explicit.

| Role | Responsibility |
|---|---|
| Incident Commander | Declares incident, scope, priorities, updates and final recovery decision |
| Database Recovery Lead | Selects restore point, executes PostgreSQL restore, verifies schema/integrity |
| Infrastructure/Platform Lead | Recovers networking, secrets, web deployment, Redis and worker runtime |
| Storage Recovery Lead | Restores files/versions, verifies checksums and access policy |
| Finance/Reconciliation Lead | Validates payments, refunds, settlements, allocations, deposits and ledger |
| Security/Privacy Lead | Handles containment, credentials, audit evidence, legal holds and deletion tombstones |
| Product/Customer Communications Lead | Coordinates service-status and customer communication |
| Independent Approver | Approves production promotion and high-impact recovery/financial release where required |

Rules:
- The person executing a destructive restore should not be the sole approver of its production release.
- Finance must sign off before resuming financial mutations where payment/ledger state was impacted.
- Security/privacy must sign off when compromise, deletion, data exposure, holds or audit integrity are involved.
- All decisions and approvals must be recorded in the incident timeline and AUDIT-LOGGING.md model.

## 21. Communications and service status

Prepare templates for:
- partial service degradation;
- payment status uncertainty;
- tenant/owner portal read-only mode;
- scheduled recovery window;
- confirmed recovery;
- affected document or data restoration gap;
- post-incident summary.

Communication rules:
- do not claim a payment failed while its provider outcome is unknown;
- do not ask users to retry payment until duplicate-charge risk is resolved;
- distinguish temporary UI unavailability from actual loss of a financial record;
- avoid disclosing other tenants' or organizations' data in incident messages;
- provide an approved support route and preserve case references;
- do not claim data has been restored or erased before validation completes.

## 22. Monitoring and alerting

Monitor at minimum:
- last successful PostgreSQL backup timestamp;
- WAL/PITR archive freshness and gap;
- backup job success/failure and duration;
- snapshot age and restore-point availability;
- replica lag and failover health;
- restore drill age and measured restore duration;
- object version/replication lag and inventory mismatch;
- storage checksum verification failures;
- Redis availability and queue reconstruction backlog;
- oldest outbox/inbox and pending durable job age;
- payment reconciliation gap and unresolved exceptions;
- audit archive last verified batch/time range;
- deletion tombstone replay lag;
- KMS/key availability and backup access anomalies.

Alerts must identify service, environment, backup/recovery point, owner and runbook link without exposing credentials or personal data.

Define alert thresholds from approved RPO/RTO and operational measurements. “Backup job succeeded” is not enough: alert if the newest restorable point becomes older than the approved recovery objective.

## 23. Restore validation checklist

### Database and application
- [ ] Restore target timestamp/LSN documented and approved.
- [ ] Correct database/project/environment restored.
- [ ] Migration history and release compatibility verified.
- [ ] Required extensions, roles, grants and constraints present.
- [ ] Key tables and row-count/consistency checks pass.
- [ ] Unique constraints and FK checks pass.
- [ ] Organization isolation and primary-owner membership invariant pass.
- [ ] User/account status, role and session revocation evidence reconciled.
- [ ] No unsafe public ingress or production secrets in test restore.

### Financial
- [ ] Invoice snapshots and due periods are consistent.
- [ ] Payment attempts and provider references are present/reconstructed.
- [ ] Verified webhook/inbox state matches provider evidence.
- [ ] Payment allocations do not exceed captured amount.
- [ ] Refund totals do not exceed refundable amounts.
- [ ] Deposits and liability balances reconcile.
- [ ] Ledger journals balance and source links are valid.
- [ ] Gateway settlement items are reconciled or recorded as exceptions.
- [ ] Recurring invoice schedules cannot duplicate an occurrence.
- [ ] Finance sign-off recorded.

### Storage/privacy/audit
- [ ] File metadata matches object keys, versions and checksums.
- [ ] Private documents remain private and authorized.
- [ ] Deleted objects and derivatives remain inaccessible.
- [ ] Post-backup deletion tombstones replayed.
- [ ] Legal holds replayed and protected.
- [ ] Audit archive manifests/signatures verified.
- [ ] Backup and restore access audited.
- [ ] Expired export/download links do not become active.
- [ ] Processor deletion exceptions and pending acknowledgments recorded.

### Async/services
- [ ] Redis rebuilt from durable state and duplicate jobs prevented.
- [ ] Outbox/inbox processing lag measured.
- [ ] Workers run compatible release and schema versions.
- [ ] Notifications do not send stale/duplicate events.
- [ ] Schedules do not trigger until due-run reconciliation passes.
- [ ] Search/read models rebuilt from authorized source data.
- [ ] Monitoring, alerts and incident ownership active.
- [ ] Controlled customer traffic release approved.

## 24. Disaster recovery testing and drills

A DR plan is not complete until it has been exercised.

### 24.1 Drill types
- PostgreSQL point-in-time restore to isolated database.
- Full managed backup restore from the selected provider.
- Restore from a backup in a separate account/region.
- Object version recovery and checksum validation.
- Redis total loss and queue reconstruction.
- Worker crash and outbox replay.
- Audit archive verification and key rotation recovery.
- Deletion tombstone and legal-hold replay after restoring an older snapshot.
- Payment-provider reconciliation across a simulated restore gap.
- Full application release recovery after schema migration.
- Credential compromise and clean-environment rebuild.

### 24.2 Drill cadence proposal

These are planning defaults, not contractual guarantees:
- automated backup/replication health: continuous monitoring;
- automated database restore smoke test: at least monthly;
- object-storage sample restore and checksum verification: at least monthly;
- Redis rebuild rehearsal: quarterly and after queue architecture changes;
- end-to-end financial reconciliation DR exercise: at least quarterly;
- full cross-system recovery exercise: at least annually and after major architecture/provider changes;
- table-top incident exercise: at least twice per year.

Security, legal, finance and provider obligations may require a higher cadence.

### 24.3 Drill evidence
Record:
- scenario and expected scope;
- backup source and recovery point;
- participants and approvals;
- actual restore duration;
- measured data gap/RPO;
- measured service recovery/RTO;
- validation results and failed checks;
- data deletion/hold replay results;
- provider reconciliation results;
- corrective actions, owners and due dates;
- sign-off.

A drill is failed if the restore runs but cannot prove data integrity, access isolation, deletion/hold replay or financial consistency.

## 25. Performance, cost and capacity planning

Backup/DR costs include:
- database snapshots, WAL retention and cross-region copies;
- storage versions, replication and immutable retention;
- audit archive and key management;
- provider API/report access and reconciliation labor;
- isolated restore environments and compute;
- test data generation and validation;
- monitoring, on-call and incident response.

Avoid choosing a low-cost plan whose backup retention, WAL/PITR or object versioning cannot meet the approved objective. Reassess costs as tenant/file/ledger volume increases.

Restore estimates must include index rebuild, migration, cache/search reconstruction, provider rate limits, file inventory, and reconciliation throughput—not only database download time.

## 26. Implementation sequence

**DR0 — Ownership and objectives**
- Assign incident and recovery roles.
- Approve service/data tiers and RPO/RTO.
- Choose PostgreSQL, Redis and object-storage providers based on verified capabilities.
- Define regions, data-location requirements, encryption/key ownership and backup retention.

**DR1 — PostgreSQL protection**
- Enable automated encrypted backups and PITR/WAL where supported.
- Alert on backup/WAL freshness.
- Document snapshot/restore procedure and credentials.
- Run isolated restore test before production writes.

**DR2 — Object storage**
- Configure versioning/replication/backup as approved.
- Create object inventory/checksum process.
- Protect lifecycle and version deletion policies.
- Test file restoration plus metadata/authorization reconciliation.

**DR3 — Durable async recovery**
- Ensure outbox, inbox, idempotency and schedule/job state are in PostgreSQL.
- Implement deterministic queue rebuild and dedupe.
- Add worker pause/resume controls.
- Test Redis loss without duplicate business effects.

**DR4 — Financial recovery**
- Build provider reconciliation reports and restore-gap workflow.
- Validate ledger and allocation invariants.
- Establish finance approval gate.
- Simulate lost local payment confirmation with successful provider capture.

**DR5 — Security/privacy and audit**
- Implement deletion tombstone replay and hold propagation.
- Verify audit archive and backup access evidence.
- Test compromised-secret rotation and isolated restore.

**DR6 — Operational readiness**
- Publish runbooks and contact tree.
- Automate restore smoke tests and metrics.
- Exercise tabletop and full DR scenario.
- Approve customer communication templates.

## 27. Release gates

Do not declare Nestora production-ready until:
- every durable system has an owner and recovery path;
- approved RPO/RTO are achievable on selected provider plans;
- PostgreSQL backup and PITR configuration are verified;
- object storage bytes, versions and metadata can be recovered;
- Redis work can be rebuilt from PostgreSQL without duplicate effects;
- source code, migrations and deployment configuration can be redeployed;
- secrets and encryption/signing keys have a tested recovery/rotation process;
- financial recovery includes external provider reconciliation and ledger validation;
- webhook inbox, idempotency and outbox identities survive/rebuild safely;
- audit archive and legal holds survive recovery;
- post-backup deletion decisions are replayed before customer access;
- restore drills measure actual RPO/RTO and produce evidence;
- production release after recovery requires independent approval.

## 28. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| DR-OD-01 | Final RPO/RTO by service/data tier | Product, engineering, finance |
| DR-OD-02 | PostgreSQL provider plan, WAL/PITR capability and retention | Infrastructure |
| DR-OD-03 | Cross-region/account backup location and data-residency requirements | Security/legal |
| DR-OD-04 | Backup retention schedule and immutable-copy duration | Legal/privacy/security |
| DR-OD-05 | S3 versioning, replication and object-lock policy | Infrastructure/security/legal |
| DR-OD-06 | KMS key backup, rotation and break-glass model | Security |
| DR-OD-07 | Redis persistence setting and maximum queue rebuild time | Engineering |
| DR-OD-08 | Independent audit archive backup and verification ownership | Security |
| DR-OD-09 | Financial recovery sign-off and reconciliation thresholds | Finance |
| DR-OD-10 | Maximum acceptable read-only/payment-maintenance window | Product/finance |
| DR-OD-11 | DR exercise cadence and external provider escalation contracts | Operations |
| DR-OD-12 | DNS/domain and Vercel recovery ownership | Infrastructure |
| DR-OD-13 | Restore environment isolation and access approval | Security |
| DR-OD-14 | Deletion tombstone source and independent recovery mechanism | Privacy/engineering |

No planning target becomes a service commitment until the provider, contract, architecture and measured drill prove it.

## 29. Cross-document consistency rules

- DATABASE-SCHEMA and DATABASE-CONSTRAINTS define durable business and financial invariants.
- DATABASE-MIGRATIONS defines schema recovery/forward-fix behavior.
- DEPLOYMENT defines release, infrastructure and environment separation.
- BACKGROUND-JOBS and WEBHOOKS-AND-IDEMPOTENCY define durable async state and replay safety.
- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY define authoritative provider evidence and financial reconciliation.
- FINANCIAL-DOMAIN defines ledger postings and correction rules.
- FILE-STORAGE defines object states, versioning, private access and deletion.
- AUDIT-LOGGING defines audit event integrity and evidence.
- DATA-LIFECYCLE defines retention, legal holds, deletion and tombstone replay.
- SECURITY defines credential, encryption and incident controls.
- OBSERVABILITY and INCIDENT-RUNBOOKS define detection, escalation and response.
- TESTING defines automated restore, concurrency and failure-injection acceptance.

If a recovery procedure conflicts with a domain invariant, stop and resolve the inconsistency before executing the procedure. A restore is not permission to bypass financial, tenant-isolation, audit, deletion or legal-hold rules.

---

**Implementation rule:** Restore the system to a known-good point, reconcile every external effect, replay newer privacy/security decisions, rebuild ephemeral infrastructure from durable state, and reopen writes only after independent validation.
