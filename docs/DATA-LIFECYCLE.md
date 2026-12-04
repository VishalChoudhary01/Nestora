# Nestora — Data Lifecycle, Retention, Erasure and Privacy Operations

**Status:** Target product, data-governance and engineering specification  
**Product:** Nestora — India-first rental property management SaaS with an integrated rental marketplace  
**Architecture:** TypeScript strict · Next.js App Router · modular monolith · PostgreSQL/Prisma · Redis-backed workers · private S3-compatible storage  
**Default market settings:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, BUSINESS-RULES, STATE-MACHINES, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, AUTHENTICATION, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, ADMIN-GOVERNANCE, SECURITY, AUDIT-LOGGING, FILE-STORAGE, NOTIFICATIONS, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, DEPLOYMENT, BACKUP-AND-DISASTER-RECOVERY, INCIDENT-RUNBOOKS, LOCALIZATION-AND-I18N, LEGAL-AND-COMPLIANCE-CHECKLIST

> This document defines the lifecycle architecture to implement. It is not a legal opinion, approved retention schedule, or evidence that deletion/anonymization jobs are deployed. Retention periods, lawful processing purposes, statutory timelines, cross-border transfers, and legal-hold rules must be approved by qualified counsel and the responsible privacy owner before production.

---

## 0.1 Legal applicability and commencement source

Use `LEGAL-AND-COMPLIANCE-CHECKLIST.md` for the dated DPDP commencement matrix, transitional IT Act/SPDI questions, Data Fiduciary/Processor role assessment, rights/grievance readiness and counsel-approved retention decisions. This document defines technical lifecycle behavior; it does not determine the lawful basis, statutory retention period or final legal role. Revalidate the law and commencement status for the actual release date.

## 1. Purpose

Nestora collects and processes data about property owners, organization staff, tenants, applicants, rental seekers, platform administrators, properties, agreements, maintenance, communications and financial transactions.

The platform needs a consistent way to decide:
- why a data item is collected and used;
- which person or organization is responsible for it;
- which systems and vendors hold copies;
- who may access, change, export or disclose it;
- how long it is needed and what event starts that retention period;
- when it must be archived, anonymized, deleted or preserved;
- how deletion reaches object storage, search indexes, caches, analytics, vendors and backups;
- how a legal hold or financial obligation changes an otherwise normal deletion workflow;
- how Nestora can demonstrate that the approved lifecycle policy was applied.

The goal is not to delete everything immediately when an account closes, nor to retain everything indefinitely because it might someday be useful. The goal is purpose-bound, minimal, secure and demonstrable data handling throughout the full lifecycle.

## 2. Scope and terminology

### In scope
- Personal data and account/profile information. Locale/language preferences are user preference data and must be covered by access, correction, retention and erasure workflows.
- Organization, property, applicant, tenant and tenancy information.
- Rental agreements, identity documents and other uploaded files.
- Invoices, payments, refunds, security deposits, expenses and ledger records.
- Notifications, communications and recipient preferences.
- Authentication/session/security records.
- Audit events, operational logs and provider callback records.
- Exports, search indexes, caches, derived media, analytics and backups.
- Account closure, organization closure, data access/correction/erasure requests, legal holds and incident preservation.
- Processors, subprocessors and vendor deletion evidence.

### Terms used in this document
- **Data subject / Data Principal:** the individual to whom personal data relates; use the legally applicable defined term in notices and workflows.
- **Data Fiduciary / controller-like responsibility:** the party that determines the purpose and means of processing under the applicable law. Counsel must determine whether Nestora, an owner organization, or both hold this responsibility for each processing activity.
- **Processor:** a vendor or service provider processing personal data on documented instructions for another party.
- **Retention trigger:** an explicit event from which a retention period is calculated, such as account closure, tenancy end, invoice settlement or last activity.
- **Erasure:** removal or irreversible destruction of data where no valid retention exception applies.
- **Anonymization:** irreversible transformation such that a person is no longer identifiable using means reasonably likely to be used.
- **Pseudonymization:** replacement of direct identifiers with a separate reference/key. It reduces exposure but remains personal data where re-identification remains possible.
- **Legal hold:** a documented restriction preventing deletion or alteration of specified information for a defined legal, regulatory, dispute, investigation or preservation purpose.
- **Tombstone:** a minimal durable deletion marker used to ensure that asynchronous systems and restored backups do not reintroduce erased data.

## 3. Non-negotiable principles

1. **Purpose limitation.** Every personal-data category must have a documented purpose and approved processing basis.
2. **Data minimization.** Collect only what is needed for the stated workflow. Do not retain redundant copies for convenience.
3. **Storage limitation.** Every retained category has a policy, trigger, owner, review date and disposition action.
4. **Business truth remains intact.** Closing an account must not silently erase a tenancy, invoice, payment, refund, deposit or posted ledger history that must be preserved.
5. **Access is separate from retention.** A person may lose application access while some records remain lawfully retained.
6. **Organization and individual lifecycles differ.** Closing a user account, leaving an organization, ending a tenancy and closing an organization are separate workflows.
7. **Legal hold is explicit.** A hold has a scope, reason, approver, owner, start date, review date and release process.
8. **Deletion must propagate.** Primary database deletion alone is insufficient if files, exports, caches, search indexes, vendors or backups still contain the data.
9. **Backups are governed copies.** Backup retention and restore procedures must preserve deletion and legal-hold decisions.
10. **Do not invent legal retention periods.** Use approved policy configuration, not scattered hard-coded numbers.
11. **No invisible indefinite retention.** Any exception must identify its purpose, authority, scope and review point.
12. **Audit the lifecycle.** Requests, decisions, holds, exports, anonymization, deletion attempts, failures and completion are auditable without copying the data being erased into the audit log.

## 4. Regulatory baseline and India-specific planning

Nestora's initial market is India. The legal/privacy owner must maintain a current applicability register rather than treating this document as legal advice.

### 4.1 DPDP Act and Rules — staged commencement

As checked on **29 November 2026**, the Digital Personal Data Protection Act, 2023 and Digital Personal Data Protection Rules, 2025 have commencement provisions that are phased. The Gazette notification for the DPDP Rules, 2025 (G.S.R. 846(E), dated 13 November 2025) says:
- Rules 1, 2 and 17–21 commence on publication;
- Rule 4 commences one year after publication, i.e. **13 November 2026**;
- Rules 3, 5–16, 22 and 23 commence eighteen months after publication, i.e. **13 May 2027**.

The Act's separate commencement notification (G.S.R. 843(E), dated 13 November 2025) also phases commencement of Act provisions. Therefore, do not state that every substantive Act/Rules obligation was already in force on the date this document was written. Equally, do not delay engineering readiness until the future commencement date.

Primary and government references:
- [MeitY — Gazette of India, Digital Personal Data Protection Rules, 2025 (G.S.R. 846(E), 13 November 2025)](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)
- [MeitY — Gazette of India, DPDP Act commencement notification (G.S.R. 843(E), 13 November 2025)](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)
- [Press Information Bureau — DPDP Rules, 2025 notified, 17 November 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655)

**Important implementation consequence:** Rule 4's commencement date has passed as of 29 November 2026. Most of the other operational Rules listed above have the scheduled 18-month commencement date of 13 May 2027. Counsel must confirm the effect of the current Gazette, corrigenda, any subsequent amendments/orders, the Act commencement notification and Nestora's actual role before launch. This document deliberately does not convert a future commencement provision into a claim of current compliance.

### 4.2 Legal applicability register

Before production, counsel must map at least:
- DPDP Act and Rules and their actual commencement as amended/notified;
- any transitional or still-applicable Information Technology Act/SPDI requirements;
- tax, accounting and financial recordkeeping obligations relevant to owner organizations and Nestora's own SaaS billing;
- payment-provider, banking, gateway and settlement contract requirements;
- rental, tenancy, consumer, marketplace and e-commerce obligations where applicable;
- employment and contractor data obligations for staff/admin users;
- child-data requirements where minors appear in tenant/occupant records;
- evidence-preservation, litigation, law-enforcement and court-order obligations;
- foreign processor, storage-region and cross-border transfer conditions.

Do not assert that one universal retention duration applies to all records. Different data, entity roles, purposes and legal duties may require different treatments.

### 4.3 Controller/Fiduciary role allocation

Nestora may process data for its own purposes (for example, account security, service administration and platform billing) and process organization-controlled data to provide property-management tooling. The owner organization may independently determine why it collects tenant, applicant and agreement information.

This allocation must be assessed per purpose:
- identify who determines the purpose;
- identify who selects essential means;
- document each party's role;
- define instructions and processor terms;
- define breach, rights-request and deletion cooperation;
- define subprocessor and data-location disclosures;
- prevent either party from assuming the other has completed its duties.

Do not use a generic statement such as “Nestora owns all customer data.” Ownership, custody, access rights, processing responsibility and contractual control are different concepts.

## 5. Data inventory and ownership

Maintain a living data inventory linked to code modules, database tables, storage categories and vendors.

Each inventory entry must include:
- stable data category ID;
- category description and representative fields;
- data subject types;
- purpose and approved processing basis;
- responsible Data Fiduciary/organization role (pending legal mapping);
- collection source and notice/consent version where applicable;
- systems of record and copies/derivatives;
- processor/subprocessor list;
- sensitivity class;
- permitted recipient and access scope;
- retention class and trigger;
- legal/regulatory/contractual hold rules;
- disposition: delete, anonymize, aggregate, archive or preserve;
- policy owner, approval date and next review date.

### 5.1 Initial Nestora inventory

| Domain | Data examples | Primary system of record | Typical lifecycle trigger |
|---|---|---|---|
| Global account | User profile, normalized phone/email, status | PostgreSQL users | Account closure / last lawful service purpose |
| Credentials/security | Password hash, sessions, verification challenges | PostgreSQL auth tables and security systems | Rotation, revoke, expiry, closure |
| Organization/team | Workspace, membership, roles, invitations | PostgreSQL organization domain | Membership removal / organization closure |
| Property inventory | Property, unit, address, listing content | PostgreSQL property domain | Archive / listing withdrawal / organization closure |
| Marketplace | Applications, enquiries, viewing requests | PostgreSQL marketplace domain | Workflow end / dispute or legal retention trigger |
| Tenant profile | Identity/contact/relationship data | PostgreSQL tenant domain | Tenancy end / account or organization lifecycle |
| Tenancy/agreement | Dates, occupants, agreement metadata and versions | PostgreSQL tenancy domain plus private storage | Tenancy end / dispute / legal obligation |
| Identity/tenant documents | IDs, verification files, supporting evidence | Private object storage plus metadata | Verification purpose completion / retention trigger / hold |
| Financial | Invoices, payment, allocations, refunds, deposits, journal | PostgreSQL financial domain | Settlement/period end / applicable accounting and legal duties |
| Notifications | In-app records, delivery metadata, preferences | PostgreSQL notification domain/provider metadata | Delivery, read, category TTL and account closure |
| Support/platform | Cases, access grants, moderation decisions | Platform control-plane database | Case closure / investigation / hold |
| Audit/security | Audit events, access evidence, security events | Audit journal and protected archive | Approved security/legal retention schedule |
| Operational telemetry | Logs, traces, metrics, crash reports | Observability providers | Short operational retention / incident hold |
| Files/exports | Generated reports, downloads, derivatives | Private object storage | Export expiry / purpose completion |
| Analytics | Aggregated usage and product metrics | Analytics store | Analytics purpose expiry / aggregation policy |
| Backups | Database/object-store recovery copies | Backup provider | Backup rotation and restore lifecycle |

This table is an inventory starting point, not a legal retention determination.

## 6. Data classification and handling

Use an internal handling classification. It is a security control, not a claim that these are statutory categories.

| Class | Examples | Baseline controls |
|---|---|---|
| Public | Published listing fields, public help content | Approved publication, integrity and abuse controls |
| Internal | Product configuration, non-sensitive operational metadata | Authenticated staff access, least privilege |
| Confidential personal | Name, phone, email, tenant/application details | Purpose-based access, encryption, minimization, retention and redaction |
| Restricted personal/document | Identity documents, agreements, private tenant notes, bank/payment references | Strong role/scope checks, private storage, access audit, restricted export, short-lived transfer access |
| Restricted security secret | Password hashes, OTP verifiers, session token hashes, API keys, signing keys | Secret-specific storage and access; never log; strict rotation and separation |
| Financial/legal evidence | Invoices, immutable payment/ledger history, dispute/legal records | Financial integrity controls, restricted correction, approved retention and legal hold |

Classification rules:
- classify a whole record by its most sensitive field unless fields are separately protected;
- do not put restricted fields into generic JSON metadata;
- derived previews, thumbnails, exports and analytics may retain the original classification;
- pseudonymized data is not automatically anonymous;
- a public listing must be a deliberate projection from private inventory, not an exposure of the entire property or tenant record.

## 7. Collection, notice and purpose registry

Before a feature collects personal data, its owner must define:
- the exact field(s) collected;
- why each field is necessary;
- whether it is mandatory or optional;
- what user-facing notice is presented;
- the applicable processing basis under current law;
- who can access it;
- whether it is shared with a processor or organization member;
- the retention class and deletion trigger;
- what happens when the user refuses or withdraws permission, where relevant.

Do not collect identity-document images merely because a file-upload component exists. Require an approved use case, verification procedure, restricted access and retention plan.

Keep a versioned purpose registry. A purpose change that materially expands processing must trigger review of the notice, lawful basis, consent/withdrawal handling, downstream integrations and retention policy.

Consent is not a universal substitute for identifying the applicable lawful basis. Conversely, describing something as “necessary for service” does not automatically make it necessary or lawful. Legal review must approve the mapping.

## 8. Retention policy model

Retention durations must be configuration/policy data with approval and versioning, not magic numbers embedded in route handlers or cron jobs.

A retention policy definition should identify:
- `policy_key` and version;
- data category/table/object type;
- jurisdiction and responsible entity;
- purpose and authority/legal basis;
- retention trigger definition;
- retention interval or event-based rule approved by counsel;
- disposition action;
- exceptions and hold behavior;
- policy effective date and superseded date;
- approving owner and legal/privacy review reference;
- next review date.

### 8.1 Example typed policy contract

```ts
type RetentionAction =
  | "delete"
  | "anonymize"
  | "aggregate"
  | "archive_restricted"
  | "preserve_under_hold";

type RetentionPolicy = {
  key: string;
  version: number;
  category: string;
  jurisdiction: string;
  trigger: {
    event: string;
    source: string;
  };
  duration: {
    value: number;
    unit: "days" | "months" | "years";
    approved: boolean;
  };
  action: RetentionAction;
  legalBasisReference: string;
  approvedBy: string;
  effectiveAt: string;
  reviewAt: string;
};
```

The numeric duration above is a schema shape only; it is not an approved value. A policy without an approved duration/trigger must not be used to automatically delete production records.

### 8.2 Retention calculation rules

- Store policy version applied to each lifecycle decision.
- Use server timestamps and explicit timezone semantics.
- Do not calculate a due date from a mutable client clock.
- Distinguish event date, period end date, closure date, last activity and final settlement date.
- Define whether a period expires at the start or end of a calendar date and use UTC instants for execution.
- If a new legal requirement extends retention, update policy prospectively and identify records in scope.
- If a policy is shortened, run a reviewed impact analysis before deletion.
- A legal hold suspends destructive disposition only for its documented scope.
- A failed job must remain retryable and visible; it must not silently mark the record erased.

## 9. Data category retention matrix — decisions required

The following matrix sets the required treatment, but intentionally leaves retention periods unassigned.

| Category | Retention trigger to define | Expected disposition | Important exception |
|---|---|---|---|
| Pending registration data | Challenge expiry / abandoned registration | Delete expired unused details and challenge data | Abuse/security evidence may have a separate approved schedule |
| Active user profile | Account closure or end of purpose | Delete, anonymize or preserve only required references | Linked tenancy, finance, disputes, or legal hold |
| Password credential | Password reset, credential replacement, account closure | Replace/revoke; securely remove obsolete hash | Security incident preservation under approved hold |
| Sessions and refresh/security tokens | Revoke, expiry, compromise or closure | Revoke immediately; purge expired hashes per policy | Incident evidence may preserve minimal metadata, never live token |
| OTP/verification challenge | Expiry, verified, superseded or locked | Remove verifier and secret material; retain minimal abuse evidence only as approved | Investigation/legal requirement |
| Organization membership | Member removal / organization closure | Revoke access and preserve role/action history | Audit/legal record |
| Owner organization | Closure completion and financial/legal dependency resolution | Close/archive organization; dispose of eligible data by category | Active tenants, pending money, claims, records, legal hold |
| Marketplace application/enquiry | Workflow completion / withdrawal | Delete or anonymize when purpose expires | Consumer dispute, abuse review or legal obligation |
| Tenant profile | End of tenancy / account closure | Minimize direct identifiers when permitted | New/ongoing tenancy, deposit/refund, dispute, safety issue |
| Tenancy and occupant history | Tenancy end and applicable legal/accounting period | Preserve required historical facts; minimize excess personal detail | Claim, court order, tax/accounting requirement |
| Rental agreement and versions | Agreement expiry/end plus applicable legal period | Restrict/archive, then securely delete if no hold/duty | Litigation, claims, legal hold |
| Identity/verification documents | Verification purpose completion or expiry | Delete when no longer needed; keep verification outcome/minimal evidence if lawful | Active legal requirement or documented dispute |
| Invoices and credit notes | Accounting/tax trigger defined by counsel | Preserve immutable issued records; correct by credit/adjustment | Statutory retention, audit, dispute |
| Payments, allocations and refunds | Final settlement/refund/reconciliation | Preserve financial evidence with minimization | Accounting, tax, payment-provider or legal duties |
| Ledger and deposit journals | Period close / transaction date as legally defined | Preserve immutable postings and reversals | Mandatory financial/audit recordkeeping |
| Maintenance photos/attachments | Case closure / property relationship end | Delete or archive based on necessity and evidence policy | Injury, insurance, dispute or legal hold |
| Notification content | Category-specific event/delivery/expiry | Purge message body after need expires; retain minimal delivery evidence if justified | Security/financial proof and legal requirement |
| Notification delivery metadata and attempt history | Final delivery/attempt outcome and provider callback | Retain minimal provider/account/message references, normalized outcomes, safe error codes and timestamps under an approved schedule; purge excess destination/message data | Provider dispute, abuse investigation or legal hold |
| Support cases | Case closure | Minimize attachments and sensitive copied data; retain case record per schedule | Security incident, complaint, legal hold |
| Audit events | Event time and applicable policy | Preserve in append-only journal/archive for approved period | Investigation, legal hold or other mandatory retention |
| Operational logs/traces | Event time / operational purpose | Rotate and delete under short operational schedule | Active incident/legal preservation |
| Generated exports | Creation and expiry | Short-lived private storage; delete file and temporary copies | Legal hold or explicit approved recordkeeping |
| Search/cache/derived media | Source deletion or permission change | Invalidate and purge derivatives | Retain only non-identifying approved aggregate |
| Analytics aggregates | Aggregation and purpose review | Keep only if genuinely anonymous and purpose remains valid | Re-identification risk or purpose expiry |
| Backups | Backup creation and rotation schedule | Expire under backup policy; ensure deletion tombstones replay after restore | Legal hold and approved immutable backup schedule |

A category must not be deleted solely because the table says “expected disposition.” The actual record-level decision must evaluate all holds, dependencies and applicable legal duties.

## 10. User account lifecycle

An account is a global identity and may be linked to multiple organizations, tenant profiles, applications or other relationships. Closing it is not the same as deleting all related business records.

### 10.1 Suggested lifecycle

```text
ACTIVE
  |
  | verified closure request + recent authentication
  v
CLOSURE_REQUESTED
  |
  | dependency / hold / ownership checks
  +-----------------------------+
  |                             |
  v                             v
BLOCKED_PENDING_ACTION       CLOSURE_APPROVED
  |                             |
  | resolve dependency          | revoke active sessions
  | or withdraw request         | disable sign-in
  +----------->                  | create lifecycle tasks
                                v
                         RETENTION_PROCESSING
                                |
                 +--------------+--------------+
                 |              |              |
                 v              v              v
             DELETE          ANONYMIZE      PRESERVE
                 +--------------+--------------+
                                |
                         CLOSURE_COMPLETED
```

This is a target lifecycle. Exact persisted enum values must be reconciled with STATE-MACHINES.md and DATABASE-SCHEMA.md before migrations.

### 10.2 Closure request workflow

1. Require an authenticated user and recent re-authentication/step-up appropriate to the account risk.
2. Explain what closure means, what access is lost and which categories may need to be retained.
3. Verify the requester controls the account using an approved verification method.
4. Create a durable closure request and correlation ID.
5. Check active platform grants, organization ownership, memberships, tenant/occupant relationships, pending invitations, marketplace applications, unresolved cases, subscription obligations, invoices, payments, refunds, deposits, agreements and legal holds.
6. Determine if a dependency requires transfer, completion or a documented hold.
7. If the user is an organization's primary owner, require approved ownership transfer or a separate organization closure workflow. Do not silently assign a new owner.
8. Revoke active sessions and credentials when closure is accepted under the security policy. Do not leave a live session merely because some records must be retained.
9. Disable interactive sign-in while data-lifecycle work is pending, subject to an approved appeal/cancellation window.
10. Schedule category-specific delete/anonymize/archive tasks.
11. Process internal systems and vendors, then record completion evidence.
12. Confirm completion or clearly explain retained categories and any outstanding work.

### 10.3 Closure blockers and dependency handling

| Dependency | Required treatment |
|---|---|
| Primary owner of active organization | Ownership transfer or separately approved organization closure |
| Active tenant/occupant relationship | Resolve access and tenancy relationship; do not erase the owner's or tenant's historical contract |
| Pending payment or unknown gateway outcome | Reconcile before final financial disposition |
| Pending refund or deposit return | Complete or preserve required contact/financial references |
| Active dispute, complaint or support investigation | Apply a scoped legal/security hold where justified |
| Platform admin grant | Revoke/transfer according to privileged-access governance |
| Active export or signed file access | Revoke links/tokens and terminate export job where possible |
| External processor copy | Start processor deletion/instruction workflow and track acknowledgment |
| Legal hold | Preserve only the records and scope covered by the hold |

Not every dependency should permanently block account closure. Some require a transfer, some require access revocation plus restricted retention, and some require a temporary processing state. The workflow must state which outcome applies.

### 10.4 Closure cancellation

If product policy permits cancellation before irreversible disposition:
- re-authenticate the requester;
- verify the request is still cancellable;
- stop not-yet-started destructive jobs;
- restore access only after security checks and session re-issuance;
- preserve the request/cancellation audit events;
- never recreate deleted credentials or previously erased secrets.

**OPEN DECISION:** closure grace period and cancellation cutoff. Legal/security review required.

## 11. Organization lifecycle and customer-data responsibilities

Organization closure is not account closure.

An organization can contain properties, active tenancies, tenant documents, issued invoices, payment allocations, deposit liabilities and legal evidence. Closing the organization must not cascade-delete its contents.

Before closure:
- verify the requester is the primary owner or has the required delegated permission;
- resolve active tenancies and tenant access according to the tenancy workflow;
- transfer or settle outstanding financial obligations;
- resolve pending gateway payments, refunds, deposits and reconciliation exceptions;
- export records where the owner has an authorized right and the export is safe;
- identify legal holds, claims, statutory duties and contractual requirements;
- stop new listing/application activity and scheduled recurring operations according to policy;
- define which staff and tenants retain limited portal access for outstanding workflows;
- define post-closure access, billing and support contact.

Organization closure should transition business records into a closed/restricted state. Retention and deletion operate per data category, not via database cascade.

### 11.1 Customer organization and Nestora responsibilities

For tenant/application data managed by an owner organization:
- the organization may be responsible for deciding the rental-management purpose;
- Nestora may process such data to provide the contracted service;
- Nestora may separately process account/security/billing information for its own service purposes;
- the contractual and legal roles must be mapped before processing begins.

Provide the organization with appropriate tenant-data export and deletion tools, but enforce Nestora's own obligations, holds and security controls. An owner cannot request deletion of data belonging to another organization or bypass a tenant's applicable rights.

## 12. Tenant, tenancy and occupant lifecycle

A tenancy is historical. Move-out closes an occupancy period; it does not erase the existence of the tenancy.

Rules:
- keep tenancy start/end, unit relationship, rent terms and approved business state history according to the applicable record schedule;
- retain only the personal details necessary to explain and administer the tenancy;
- do not keep identity-document copies indefinitely merely because the tenant profile remains;
- separate identity verification status/evidence from the source document bytes;
- handle co-tenants/occupants as separate data subjects where applicable;
- ensure a departing tenant's portal access is restricted according to the tenancy and account policy;
- preserve unresolved rent, deposit, refund, damage, maintenance or legal claims through the approved hold/retention process;
- remove access to another tenant's documents and private notes immediately when the relationship/permission ends;
- do not allow an organization to erase tenant records to hide a disputed transaction.

A tenant may request account closure while an owner organization still has a legal or operational need to retain some tenancy records. Access closure and record erasure must therefore be separate decisions.

## 13. Document and object-storage lifecycle

FILE-STORAGE.md owns the technical object-storage design. This section defines lifecycle requirements.

### 13.1 File states

Typical states include:
- upload intent created;
- uploading;
- quarantined;
- validation/scanning pending;
- available/private;
- published derivative (only where allowed);
- archived/restricted;
- deletion pending;
- deleted/purge verified;
- legal hold.

The exact state machine and names must remain consistent with FILE-STORAGE.md and STATE-MACHINES.md.

### 13.2 Deletion workflow for a file

1. Authorize the delete/replace request and verify resource relationship.
2. Check ownership, retention policy, dependent records and active legal holds.
3. Mark the asset deletion-pending in PostgreSQL; do not immediately lose the storage key or audit references needed for cleanup.
4. Revoke new signed URL issuance and prevent new application reads.
5. Revoke or allow expiry of outstanding transfer URLs within their configured short TTL; where possible use provider-side access revocation or object-version controls.
6. Remove active objects, versions, multipart fragments and temporary uploads through a durable worker.
7. Remove thumbnails, previews, OCR outputs, transcoded versions, CDN caches, search references and export copies.
8. Obtain processor/storage deletion result where supported.
9. Record object deletion outcome, provider request/reference and verification timestamp.
10. Mark deletion completed only after the required targets are verified or a documented residual-copy exception is recorded.
11. Preserve a minimal tombstone and audit fact where lawful, without retaining the deleted bytes or unnecessary sensitive metadata.

### 13.3 Replacement and versioning

Replacing a signed agreement or identity document must not overwrite the historical version in place. Use an explicit new version, status transition and access rule. Retention of prior versions depends on the document category, legal requirements and hold status.

### 13.4 Public listing media

When a listing is unpublished or an organization is closed:
- remove public publication pointers;
- invalidate CDN caches and public derivatives;
- preserve private source only if an approved purpose/retention policy still applies;
- delete unused public derivatives after the configured purge process;
- do not rely on hiding a UI card while the asset remains publicly addressable.

## 14. Financial data and immutable business history

Financial records require special handling.

- Issued invoices, credit notes, payment confirmations, allocations, refund records, deposit postings and ledger entries are not ordinary profile data.
- Do not physically delete financial records to satisfy a generic account-closure request without first determining the applicable accounting/tax/legal requirement.
- Correct errors with reversals, voids where permitted, credit notes and adjustment entries.
- Minimize personal fields in retained records when possible, but do not destroy the ability to explain the transaction or reconcile payment.
- Preserve amount, currency, effective date, counterparties/reference keys and posting relationships required by the financial policy.
- Do not retain credentials or identity-document images merely because the corresponding financial record is retained.
- Keep Nestora subscription billing separate from owner-to-tenant rent accounting.
- If an account is anonymized, evaluate all copies of personal identifiers in invoice PDFs, email notifications, gateway metadata, exports, reconciliation records and audit details.

Legal/accounting counsel must approve the precise record categories and retention periods for the company and for customer organizations. Nestora must provide configurable policy support without claiming that a platform default automatically satisfies every owner's independent obligations.

## 15. Audit events, operational logs and deletion

AUDIT-LOGGING.md owns the audit event contract and integrity controls.

Data-lifecycle requirements:
- classify audit events by purpose and retention class;
- avoid copying personal data into audit metadata;
- retain actor/resource references only for the approved period;
- preserve mandatory event evidence during an approved legal hold;
- apply an approved anonymization or key-separation strategy where audit attribution may lawfully be minimized;
- do not UPDATE/DELETE immutable audit rows as a shortcut for account erasure;
- if an audit record contains data that should not have been collected, use a reviewed remediation process and preserve evidence of the correction;
- define how archived audit batches, signed manifests, indexes and backups are affected by retention expiry;
- audit every privileged retention, hold, export, correction and purge action.

Operational logs and traces are not the audit journal. They should have a separate, generally shorter retention policy and strict PII/secret redaction. A legal incident may require a scoped hold on particular log ranges; it does not justify indefinite retention of all telemetry.

## 16. Backups, replicas and restore behavior

Deleting a live database row does not immediately remove all copies from backups.

Requirements:
- define backup frequency, retention and restore objectives in BACKUP-AND-DISASTER-RECOVERY.md;
- encrypt backups and object-store backups;
- restrict restore permissions and record restore activity;
- maintain a deletion/hold tombstone or equivalent durable lifecycle ledger outside the backup snapshot lifecycle;
- after restoring a backup, replay deletion and restriction actions that occurred after the backup timestamp before returning the restored system to normal service;
- reapply session revocations and credential resets after restore where required;
- preserve legal holds that were placed after the backup timestamp;
- do not restore expired exports, signed links, push tokens, session tokens or temporary upload permissions as active;
- ensure backup expiry itself is automated and observable;
- disclose in the privacy/retention policy that immutable backups may expire through their scheduled rotation rather than being edited record-by-record, where legally permissible.

A restore drill must prove that deletion tombstones, retention-policy versions, holds and account-closure decisions are replayed idempotently.

## 17. Processors, subprocessors and vendor copies

Maintain a processor register for every vendor handling Nestora personal data.

For each vendor record:
- legal entity and service;
- purpose and data categories;
- whether vendor acts as processor or independent controller;
- processing instructions and contract/DPA;
- subprocessor list and notification process;
- storage/processing regions and transfer arrangements;
- encryption and access controls;
- incident and breach notification contact/process;
- data export and deletion capabilities;
- deletion acknowledgment/evidence;
- backup and log retention limitations;
- contract end/exit and migration plan;
- owner and review date.

When instructing a processor to delete:
1. Identify tenant/workspace scope and affected object/record IDs.
2. Send an authenticated, scoped deletion instruction.
3. Persist request ID, timestamp and policy version.
4. Track accepted, in-progress, completed, rejected or unknown state.
5. Retry safely and escalate when acknowledgment is overdue.
6. Obtain an attestation or other evidence where available.
7. Include vendor backups/replicas according to contract and legal requirements.
8. Record any exception with reason, owner and next review date.

Do not assert a vendor has deleted data merely because an API returned HTTP 202/accepted.

## 18. Data subject / Data Principal requests

The product should support the rights and request flows that apply under the law in force, contracts and Nestora's roles. Exact legal rights, exceptions, identity-verification requirements and response deadlines must be maintained by counsel.

Potential request types:
- access/information about personal data processing;
- correction or updating;
- erasure/deletion;
- withdrawal of consent where consent is the relevant basis;
- grievance/complaint;
- nomination or other statutory workflows where applicable;
- copy/export where required by applicable law or contract.

### 18.1 Request workflow

1. Receive request through an approved account channel or published grievance contact.
2. Create a request record with a unique ID and received timestamp.
3. Verify identity proportionately; do not collect extra identity documents without need.
4. Determine relevant data subjects, organizations, purposes, systems and processors.
5. Identify Nestora's and the customer organization's roles for each item.
6. Search the system-of-record inventory and data lineage map.
7. Classify each result as disclose, correct, erase, anonymize, retain/restrict, or out of scope.
8. Check retention obligations, legal holds, third-party data and other exceptions.
9. Obtain approval for high-impact decisions and legal exceptions.
10. Execute changes through domain-owned services and lifecycle workers.
11. Propagate to object storage, indexes, caches, exports, analytics and processors.
12. Verify completion and record residual copies/expiry schedule.
13. Respond through an authenticated channel with outcome, scope, retained categories and complaint/escalation path as applicable.
14. Close the request only when its required tasks are complete or an approved exception is documented.

### 18.2 Avoid account enumeration and unauthorized disclosure

- Do not reveal whether another person has a Nestora account.
- Do not disclose another tenant's, co-occupant's or applicant's personal data.
- An owner organization cannot view a user's global account data merely because they are a landlord.
- A tenant cannot request another occupant's identity documents through a shared tenancy.
- A support agent cannot bypass the request workflow by exporting raw database records.
- Record identity-verification result and method reference, not the identity document itself unless strictly necessary and approved.

### 18.3 Correction workflow

Corrections should update the owning domain record through its normal validation and authorization path. Preserve required history with a correction event/version. Financial and agreement history may need a formal adjustment or amendment rather than overwriting a signed/posted record.

## 19. Erasure, anonymization and pseudonymization

### 19.1 Decision sequence

For each record:
1. Is it personal data or does it make an individual identifiable?
2. Is the original collection/processing purpose still active?
3. Is there a legal, contractual, security, financial or dispute obligation to retain it?
4. Is a legal hold active?
5. Can the purpose be met with fewer fields or a shorter retention period?
6. Can a copy be anonymized while the authoritative evidence is restricted?
7. Which primary, derived and processor copies exist?
8. What is the approved disposition and verification method?

### 19.2 Deletion

Deletion should remove the data from active systems and scheduled secondary copies in accordance with the approved policy.

Do not:
- replace deleted values with arbitrary placeholders while leaving identifying metadata elsewhere;
- delete a row but retain a publicly accessible object;
- delete only the database pointer while orphaned private files remain forever;
- claim backup deletion is immediate when backups rotate on a schedule;
- delete records covered by a legal hold;
- use broad organization cascades to bypass per-category checks.

### 19.3 Anonymization

Anonymization must be tested against the realistic means available to Nestora and likely recipients:
- direct identifiers removed;
- quasi-identifiers generalized or removed;
- small groups suppressed where re-identification is possible;
- free-text notes and attachments excluded or separately reviewed;
- linkage keys and lookup tables removed or irreversibly destroyed;
- model/analytics outputs checked for leakage.

A simple hash of email/phone or replacement with a random user ID is pseudonymization if a mapping or re-identification path remains. Do not label it anonymous.

### 19.4 Pseudonymization

If retained business evidence needs a stable actor/counterparty reference:
- use a random internal surrogate;
- store the mapping separately with stricter access;
- restrict mapping access to an approved service/role;
- document the purpose and retention;
- keep the pseudonymized data classified as personal data while re-identification is reasonably possible;
- ensure exports and analytics do not expose the mapping.

### 19.5 Financial/audit preservation

Where a lawful retention obligation applies, preserve only the minimum required evidence. Separate the personal profile from the financial record where feasible. Do not remove the only linkage needed to explain a lawful transaction without an approved design.

## 20. Legal holds and preservation

A legal hold is not a permanent global freeze. It is a scoped, reviewable preservation instruction.

A hold record should include:
- hold ID and case/matter reference;
- requesting authority and verified order/document reference where applicable;
- hold owner and independent approver;
- reason and legal basis reference;
- organization, user, resource, date range, data categories and systems in scope;
- start time and review date;
- custodians and processors notified;
- restrictions on delete, anonymize, overwrite and retention expiry;
- access permissions and evidence-access audit;
- release authority, date and reason;
- post-release disposition calculation.

### 20.1 Hold precedence

- A valid hold suspends destructive lifecycle actions only within its scope.
- Do not apply a hold to unrelated users, tenants, organizations or date ranges by convenience.
- Preserve required versions and metadata, but do not grant investigators broad application access automatically.
- A hold must not prevent ordinary user access to unrelated information.
- Expiry of a hold triggers a fresh retention calculation; it does not automatically delete the data immediately.
- Conflicting orders or unclear scope must be escalated to counsel and the designated legal owner.

### 20.2 Hold release

On release:
1. verify authority and independent approval;
2. record release event;
3. re-evaluate retention policy versions and other active holds;
4. schedule eligible dispositions;
5. verify processors and archives are updated;
6. retain the hold decision/evidence according to its own approved schedule.

## 21. Background processing and deletion orchestration

Use the durable worker/outbox architecture in BACKGROUND-JOBS.md and WEBHOOKS-AND-IDEMPOTENCY.md.

Suggested job families:
- retention-policy evaluation;
- account-closure orchestration;
- organization-closure orchestration;
- data-subject request processing;
- file/object purge;
- derivative/cache/search cleanup;
- vendor deletion instruction;
- backup tombstone reconciliation;
- legal-hold placement/release propagation;
- retention exception review;
- deletion verification and report generation.

### 21.1 Job guarantees

- Durable intent is persisted before enqueue.
- Every job has an idempotency identity, policy version, scope, source request ID and correlation ID.
- Validate job payload with Zod at worker boundary.
- Re-check current hold, access and retention state immediately before destructive action.
- Use bounded batches and rate limits.
- Do not hold database transactions open while deleting objects or calling vendors.
- Retry transient failures with backoff; classify permanent, unknown and policy-blocked outcomes.
- Exhausted tasks go to dead-letter/manual review; do not mark them complete.
- A worker crash after deletion but before status update must be safe to retry.
- A new hold arriving mid-workflow must stop remaining destructive tasks; already-completed deletions cannot be reversed and must be recorded.
- Never delete source metadata before the storage deletion and verification state are durably recorded.

### 21.2 Deletion manifest

Each lifecycle request should maintain a manifest of expected targets:
- system/store name;
- entity or opaque object reference;
- category and policy version;
- requested action;
- hold check result;
- attempt/status;
- vendor/provider reference;
- verification method and timestamp;
- exception reason/owner if incomplete.

The manifest must not duplicate the actual sensitive data being deleted.

## 22. Data lineage, exports and downstream systems

Every category should have a lineage map from source-of-truth record to copies/derivatives:
- PostgreSQL base rows and materialized/read models;
- object storage versions, previews and thumbnails;
- CDN/public media cache;
- search indexes and marketplace feeds;
- in-app notification payloads and email/SMS provider content;
- versioned product analytics events, identity-linkage records, warehouses and dashboards;
- report exports and temporary download links;
- support tooling and vendor systems;
- backups, snapshots and disaster-recovery regions.

When a source record changes or is erased:
- invalidate derived values and search documents;
- remove or rebuild caches according to their TTL and purge capability;
- delete expired exports and their download grants;
- stop further notifications from stale queued events;
- process vendor requests;
- ensure analytics aggregates are not re-identifiable;
- preserve necessary integrity evidence without restoring erased content.

Do not assume that deleting a PostgreSQL row will remove a copy already sent in an email, SMS or downloaded export. Define the limits of recall in notices and operational policy.

## 23. Security and access controls

- Enforce least privilege for data inventory, retention policies, legal holds, deletion manifests and exports.
- Separate policy author, policy approver, operator and verifier for high-impact actions where feasible.
- Require step-up authentication for bulk exports, hold changes, retention-policy changes and privileged deletion overrides.
- Do not let ordinary support operators execute arbitrary cross-tenant deletion.
- Restrict production database and object-store access.
- Encrypt data in transit and at rest; manage keys and rotation under SECURITY.md.
- Use short-lived signed URLs and revoke access on account/relationship changes.
- Redact personal data from application logs, traces, job errors and alert payloads.
- Prevent tenant IDs, organization IDs and file keys from becoming authorization by obscurity.
- Audit each lifecycle request, policy change, hold decision, export, purge, exception and verification result.
- Test for cross-tenant deletion and request-IDOR vulnerabilities.

## 24. Incident and breach response

A suspected exposure, loss, corruption or unauthorized access must activate INCIDENT-RUNBOOKS.md and the approved security response process.

Lifecycle-specific steps:
1. contain access and revoke affected sessions/keys/links;
2. preserve scoped evidence and do not run routine deletion against the affected data;
3. identify affected data subjects, categories, systems, processors and locations;
4. distinguish confirmed exposure from potential access;
5. establish timeline using audit events, storage logs, provider events and request/job IDs;
6. assess legal notification and response obligations under the law in force at the incident time;
7. notify processors and obtain required facts;
8. document mitigation, remediation and prevention;
9. release temporary holds only after authorized approval.

Do not hard-code a breach notification deadline based on a rule that has not yet commenced or may have been amended. Maintain an effective-date legal matrix and alert owners before relevant dates.

## 25. Monitoring and reporting

Track:
- records by data category and retention class;
- records past retention due date;
- retention jobs pending, blocked, failed and dead-lettered;
- account/organization closure stages and age;
- outstanding data subject requests and deadlines from the approved legal matrix;
- active legal holds and upcoming review dates;
- files marked deletion-pending and purge verification lag;
- processor deletion acknowledgments and overdue tasks;
- expired exports and temporary URLs;
- backup expiry and restore-test results;
- policy versions, approvals and last review;
- exceptions by owner, reason and age.

Alerts:
- expired policy with no approved successor;
- retention worker stopped or backlog above approved threshold;
- destructive job attempted during active hold;
- cross-organization deletion attempt;
- vendor deletion unknown/rejected;
- object-storage purge mismatch;
- restored backup reintroduced a deleted/closed record;
- legal hold review overdue;
- unapproved change to retention policy or retention job permissions.

Use aggregate metrics without personal identifiers. Do not put names, contact details, document IDs or message content in metric labels.

## 26. Testing requirements

### Unit tests
- retention trigger and period calculation;
- timezone/date boundary;
- policy version selection;
- hold scope matching;
- data classification and disposition choice;
- anonymization and re-identification checks;
- deletion manifest state transitions;
- processor response classification;
- purpose/notice registry validation.

### Integration tests
- account closure revokes sessions while preserving allowed financial/legal evidence;
- owner cannot close organization while required transfer/settlement workflow is unresolved;
- tenant move-out preserves tenancy history;
- legal hold blocks destructive task for exact scope only;
- hold release re-evaluates current retention policies;
- file deletion removes original, versions, preview, derivative and cache references;
- vendor 202 Accepted is not treated as completed deletion;
- worker retries after deleting an object but before status persistence;
- restored backup replays later deletion tombstones and holds;
- retention policy update does not silently rewrite previously executed decisions;
- cross-tenant data-subject request cannot access or delete another tenant's records.

### Security and failure-injection tests
- request identity spoofing and account enumeration;
- malicious organization ID in closure request;
- duplicate erasure request;
- concurrent legal hold and deletion;
- database unavailable during tombstone commit;
- object storage unavailable during purge;
- provider/vendor timeout with unknown result;
- search index remains stale after source deletion;
- exported report remains accessible after expiry;
- backup restored from a point before account closure;
- retention operator attempts unapproved bulk policy change.

## 27. Implementation sequence

**D0 — Legal/data inventory**
- Appoint privacy/data lifecycle owner.
- Map Data Fiduciary/processor roles by purpose.
- Inventory all data, stores, processors, copies and notices.
- Build applicable-law commencement and obligation register.
- Approve retention policy categories and initial durations.

**D1 — Foundation**
- Add versioned retention-policy registry and lifecycle request/manifest models.
- Add legal-hold model and approval workflow.
- Add actor, authorization and audit contracts.
- Add purpose and data inventory to engineering ownership process.

**D2 — Access and account closure**
- Implement verified account closure request and dependency preflight.
- Revoke sessions and credentials safely.
- Separate user closure from organization closure and tenancy end.
- Implement status, progress, blocker and completion UI.

**D3 — Files and exports**
- Implement object/version/derivative purge.
- Expire exports and revoke access.
- Add processor deletion integration and evidence capture.

**D4 — Rights requests and anonymization**
- Implement intake, identity verification, scope discovery, review and response.
- Implement reviewed anonymization/pseudonymization patterns.
- Test re-identification and downstream propagation.

**D5 — Retention operations**
- Schedule policy evaluation and purge workers.
- Add backup tombstone replay and restore tests.
- Add monitoring, overdue queues and exception review.

**D6 — Compliance readiness**
- Review current legislation, rules, commencement and contractual requirements.
- Complete processor agreements and notice updates.
- Exercise incident, legal-hold and deletion runbooks.
- Re-approve policies before each material legal/platform change.

## 28. Release gates

Do not launch the corresponding lifecycle features until:
- every collected data category has an owner, purpose, classification, store lineage and retention policy;
- no production deletion policy uses an unapproved duration;
- account closure, organization closure and tenancy end are separate workflows;
- pending payments, refunds, deposits, ownership, disputes and legal holds are handled;
- session revocation is immediate when closure is accepted under policy;
- historical invoices, payments, ledger and audit facts are not cascade-deleted;
- files, derivatives, exports, CDN/cache and processor copies are included;
- backup restore replays deletion/hold tombstones idempotently;
- anonymization is distinguished from pseudonymization and tested;
- lifecycle actions are audited with minimal data;
- legal applicability, notices, consent/withdrawal, retention and breach processes have qualified review;
- the DPDP phased commencement register is current for the intended launch date.

## 29. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| DATA-OD-01 | Data Fiduciary/processor role allocation for each product purpose | Legal/privacy/product |
| DATA-OD-02 | Approved purpose registry and notices by feature | Product/legal |
| DATA-OD-03 | Retention periods for accounts, verification, applications and profiles | Legal/privacy |
| DATA-OD-04 | Rental agreement and tenancy record retention | Rental/legal counsel |
| DATA-OD-05 | Financial, invoice, ledger, payment, deposit and tax record retention | Finance/tax/legal |
| DATA-OD-06 | Identity-document collection necessity and deletion trigger | Product/legal/security |
| DATA-OD-07 | Account closure cancellation window and closure blockers | Product/security |
| DATA-OD-08 | Organization closure, tenant portal and post-closure service policy | Product/legal |
| DATA-OD-09 | Legal hold authority, form, scope, review period and release approver | Legal/security |
| DATA-OD-10 | Anonymization strategy for historical financial and audit records | Privacy/finance/engineering |
| DATA-OD-11 | Data subject request intake and response process | Legal/privacy/support |
| DATA-OD-12 | Processor/vendor deletion SLA and evidence format | Procurement/legal/engineering |
| DATA-OD-13 | Backup retention, expiry and tombstone replay policy | Infrastructure/security |
| DATA-OD-14 | DPDP phased implementation plan and any later notifications/corrigenda | Legal/privacy |
| DATA-OD-15 | Child/occupant information handling and age-related requirements | Product/legal |
| DATA-OD-16 | Data region and cross-border processing assessment | Legal/security/infrastructure |
| DATA-OD-17 | Data export format, scope and post-download controls | Product/security |

Do not mark an item complete based on an engineering assumption. Record approved outcomes in ADRs/policy decisions and update affected data models, notices, APIs, jobs and tests.

## 30. Cross-document consistency rules

- PRD defines product scope and user expectations.
- BUSINESS-RULES and STATE-MACHINES define lifecycle and dependency behavior.
- DATABASE-SCHEMA and DATABASE-CONSTRAINTS define storage, relation integrity and deletion constraints.
- DATABASE-MIGRATIONS defines safe schema evolution.
- AUTHENTICATION defines account closure and credential revocation.
- AUTHORIZATION and ROLE-PERMISSIONS-MATRIX define who may request, approve and execute actions.
- ADMIN-GOVERNANCE defines privileged platform and support access.
- FILE-STORAGE defines object bytes, versions, signed URL and purge mechanics.
- AUDIT-LOGGING defines immutable evidence for lifecycle and deletion operations.
- BACKGROUND-JOBS and WEBHOOKS-AND-IDEMPOTENCY define durable, retryable execution.
- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY define financial truth and reconciliation.
- SECURITY and INCIDENT-RUNBOOKS define safeguards and response.
- BACKUP-AND-DISASTER-RECOVERY defines backup/restore objectives and procedures.
- NOTIFICATIONS defines communication; sending a notification is not proof that a data request was completed.

Where documents conflict, update the canonical owning document and record the decision. Do not implement a deletion path that violates a financial, legal, tenancy, authorization or audit invariant.

---

**Implementation rule:** Every data item must have a documented purpose, owner, access policy, retention trigger and verified end-of-life path. Account closure is not a database cascade, and retention is not permission to keep data forever.


---

## 31. Support case, message, task and evidence lifecycle

The canonical support persistence contract is `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`. Support records must have category-specific retention triggers; case closure is not an automatic deletion command.

### 31.1 Record categories

| Record | Lifecycle trigger | Required disposition |
|---|---|---|
| Case metadata/public reference | Case closure plus approved schedule | Retain minimum case identity/history, then delete or anonymize where lawful |
| Customer-visible messages | Case closure plus approved schedule | Minimize content; redact/delete eligible body while preserving lawful event evidence |
| Internal notes | Case closure plus approved schedule | Restricted access; minimize and dispose under separate internal-note policy |
| Case events | Event creation | Append-only for approved retention period; no ordinary mutation |
| Assignment/task history | Handoff/completion and approved schedule | Preserve attribution and outcome; do not rewrite history |
| Evidence bytes | Purpose completion/retention trigger | Delete from private object storage when no hold/duty applies |
| Evidence metadata/checksum | Evidence disposition | Retain minimum tombstone/proof where approved |
| Intermediary content and associated records removed/disabled under IT Rules Rule 3(1)(g), where applicable | Removal/disablement under Rule 3(1)(d), voluntary Rule 3(1)(b) action or Rule 3(2) grievance | Preserve the removed information and associated records for at least 180 days for investigation, or longer where required by a court/lawfully authorised Government agency; preserve integrity and access evidence |
| Internal SLA events | Clock completion and approved schedule | Preserve policy version and calculation evidence |
| Statutory grievance records | Legal disposition and approved schedule | Preserve only where applicability and legal retention are confirmed |
| Support access grants/read events | Grant expiry/revocation and approved schedule | Preserve who accessed what scope, when and under which grant |

### 31.2 Holds and deletion

- A support case may trigger a scoped security, complaint, dispute, legal or regulatory hold; the case itself is not automatically a legal hold.
- Hold records identify matter/case, exact record/object scope, legal basis, approver, owner, start, review date and release authority.
- Deletion workers check active holds immediately before object deletion and metadata disposition.
- Where the entity/service is covered by IT Rules Rule 3(1)(g), do not delete information or associated records removed/disabled under Rule 3(1)(d), voluntary Rule 3(1)(b) action or a Rule 3(2) grievance before the 180-day investigation-preservation period has elapsed; extend preservation when a court or lawfully authorised Government agency requires it. Link the preservation record to exact content/object versions and retain tamper-evident evidence.
- A hold on one evidence object does not freeze every record belonging to the requester or organization.
- Account erasure/anonymization must not cascade-delete a case, event or financial reference that must lawfully be preserved.
- Where content must be removed but event attribution retained, use an approved redaction/anonymization procedure and preserve a minimal non-content event.
- Object deletion, metadata tombstone, vendor acknowledgement and backup tombstone replay must be correlated and retryable.
- Do not invent fixed retention durations in code or documentation. Counsel and Privacy must approve the schedule by record category and applicable legal entity/role.

### 31.3 Access and data subject requests

- Requester export uses the requester-safe projection; it excludes internal notes, staff grant data, other users' information and internal legal analysis.
- A privacy request is not fulfilled by exporting raw support tables or unrestricted evidence buckets.
- Support Agent cannot bypass the privacy request workflow with a direct database export.
- Legal hold, financial obligation, third-party rights and statutory duties are assessed per record; preserve only the minimum necessary evidence.
- Evidence download is case-scoped and audited; signed URLs are not included in export manifests or notification logs.

### 31.4 Restore and deletion verification

- A restore must replay deletion tombstones and legal holds created after the backup point before the restored system is exposed.
- Reconcile case/evidence metadata with object-store versions and scan state.
- Confirm quarantined or deleted evidence is not made downloadable by restoring an older database snapshot.
- Run requester isolation, internal-note exclusion, grant expiry and held-evidence tests after restore.

**Release gate:** support attachments and any statutory grievance retention automation remain disabled until the category-specific schedule, hold registry, deletion worker and restore tests are approved and evidenced.
