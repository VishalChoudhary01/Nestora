# Nestora — Customer Support and Grievance Operations

**Status:** Target operating procedure and implementation contract; staffing, service targets, statutory applicability and escalation contacts require approval  
**Product:** India-first rental property management SaaS with an integrated rental marketplace  
**Applies to:** Property owners, organization staff, tenants, rental seekers/applicants, platform users, Support Agents, Platform Admin, Finance Operations, Trust & Safety, Security/Privacy and Legal owners  
**Related source-of-truth documents:** PRD, ADMIN-GOVERNANCE, ROLE-PERMISSIONS-MATRIX, AUTHORIZATION, AUTHENTICATION, API-ROUTES, API-CONTRACTS, API-BUSINESS-LOGIC, STATE-MACHINES, BUSINESS-RULES, AUDIT-LOGGING, DATA-LIFECYCLE, LEGAL-AND-COMPLIANCE-CHECKLIST, NOTIFICATIONS, ERROR-HANDLING, INCIDENT-RUNBOOKS, PAYMENT-FLOWS, PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK, FINANCIAL-DOMAIN, REPORTING-AND-ANALYTICS, ACCESSIBILITY-AND-INCLUSIVE-DESIGN, LOCALIZATION-AND-I18N, TESTING

> This document defines the target operating model. It does not claim that a staffed support desk, grievance officer, ticketing UI, call centre, support SLA, escalation rota or customer-service provider currently exists. Do not publish service hours, response promises, statutory-role claims or resolution deadlines until the operating model, staffing, legal applicability and escalation ownership are approved.

---

## 1. Purpose

Nestora needs one accountable way to receive, classify, investigate, communicate, escalate and close requests and complaints across its rental-management workspace and marketplace.

The operating model must make it possible to answer:

1. Who contacted Nestora, through which channel, and what did they ask or allege?
2. Which product, organization, listing, tenancy, invoice, payment, document or platform action is involved?
3. Who owns the case now, what is the next action, and what deadline or review trigger applies?
4. What information was accessed, what customer-visible response was sent, and what evidence supports the outcome?
5. Does the matter require Finance, Trust & Safety, Security/Privacy, Legal, an incident commander or an external provider?
6. Was the customer's underlying business record actually corrected, or was the support conversation merely closed?

A support case is an operational record. It is not a substitute for an invoice, payment receipt, tenancy record, legal notice, provider dispute, statutory complaint register or immutable audit event.

## 2. Normative language and status labels

The words **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT** and **MAY** express requirement strength.

Every policy or system capability must carry one of these implementation states in the delivery tracker:

- **Specified:** documented here or in a linked source-of-truth document.
- **Approved:** a named accountable owner accepted the policy or decision.
- **Implemented:** code and configuration exist on a named commit/environment.
- **Verified:** tests or operational evidence demonstrate the behavior.
- **Enabled:** the capability is intentionally active for the target population.

A document update does not move a feature through those states. Support operations must not describe a target workflow as available until it is implemented, verified and staffed.

## 3. Scope and boundaries

This runbook covers:

- Product help and how-to questions.
- Account, registration, OTP, session and workspace access issues.
- Property, unit, listing and marketplace enquiries.
- Rental application, viewing and communication complaints.
- Tenant and landlord service requests involving Nestora workflows.
- Rent invoice, payment status, receipt, allocation, refund and deposit enquiries.
- Maintenance workflow support and service complaints.
- Subscription, plan, entitlement and SaaS billing support.
- Marketplace reports, safety concerns, fraud allegations and moderation appeals.
- Privacy, personal-data rights and data-handling complaints.
- Security reports, suspected account compromise and data exposure.
- Consumer, intermediary or other statutory grievances where legally applicable.

Out of scope for an ordinary Support Agent:

- Giving legal, tax, investment, tenancy or accounting advice.
- Deciding ownership, title, eviction, rent entitlement or the merits of a landlord–tenant legal dispute.
- Changing source financial records to make a complaint appear resolved.
- Approving refunds, credits, ledger adjustments or chargebacks outside a delegated Finance workflow.
- Acting as a payment aggregator, holding or routing customer money without the required approved legal and provider structure.
- Accessing a customer account through silent impersonation.
- Promising a regulator, court, police authority or provider outcome.

## 4. Source-of-truth hierarchy

Use the following ownership boundaries:

| Question | Authoritative source |
|---|---|
| Product scope and intended user outcome | PRD and accepted product decisions |
| Case states and ordinary transitions | STATE-MACHINES.md |
| Platform role and privileged support access | ADMIN-GOVERNANCE.md and ROLE-PERMISSIONS-MATRIX.md |
| Exact routes and permission keys | API-ROUTES.md and API-CONTRACTS.md |
| Legal applicability and statutory grievance obligations | LEGAL-AND-COMPLIANCE-CHECKLIST.md plus current counsel-approved analysis |
| Account and personal-data rights | DATA-LIFECYCLE.md and AUTHENTICATION.md |
| Payment, refund and settlement truth | Payment provider evidence plus Nestora financial source records; see FINANCIAL-DOMAIN.md and PAYMENT-FLOWS.md |
| Accounting and finance operations | FINANCIAL-DOMAIN.md and PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md |
| Security incident handling | SECURITY.md and INCIDENT-RUNBOOKS.md |
| Customer-facing message delivery | NOTIFICATIONS.md |
| Product metrics | REPORTING-AND-ANALYTICS.md; product analytics is not case or financial truth |

When documents conflict, do not silently choose the most convenient interpretation. Stop the affected action, record the conflict and obtain the owning domain decision.

## 5. Case, complaint, grievance, dispute and incident are different records

Use precise terms:

- **Support case:** a tracked request for help, information, troubleshooting or service recovery.
- **Complaint:** an expression of dissatisfaction alleging a product, service, staff, marketplace or operational failure.
- **Statutory grievance:** a complaint that falls within a legal or regulatory grievance mechanism after counsel has assessed applicability, entity role and required process.
- **Dispute:** a contested business or legal issue, such as rent liability, deposit deduction, agreement interpretation, payment chargeback or service entitlement.
- **Security/privacy incident:** suspected compromise, unauthorized access, data exposure, account takeover or processing failure requiring incident response.
- **Marketplace report:** an allegation about a listing, applicant, owner, content, fraud, discrimination or unsafe conduct.
- **Provider dispute:** a payment-network, bank, gateway, telecom or other vendor dispute governed by that provider's process.

A single contact may create a support case and trigger one or more linked records. Do not force these different processes into one status field or assume closing a ticket closes the legal, payment, safety or security matter.

## 6. Operating principles

1. **One accountable owner:** every open case has an assigned queue and named owner or explicit unassigned-triage queue with monitored intake.
2. **Acknowledge without prejudging:** receipt confirmation is not an admission, legal finding, refund promise or resolution.
3. **Verify proportionately:** collect the least identity evidence necessary for the requested action.
4. **Scope before access:** a case ID is not permission to read an organization, tenant, payment or document.
5. **Keep the system of record authoritative:** support notes do not modify financial, tenancy, agreement, verification or moderation source records.
6. **Separate duties:** the requester, approver and executor must be separated for actions where policy requires maker-checker.
7. **Preserve original evidence:** corrections append new facts or reversal records; they do not rewrite history.
8. **Communicate next steps:** customers should know what is being investigated, who owns it and what information is still needed.
9. **No false certainty:** distinguish submitted, received, processing, confirmed, failed and unknown outcomes.
10. **Accessible and language-aware service:** communication must respect approved locale preferences and accessibility needs.
11. **No retaliation:** a complaint or appeal must not silently reduce a user's access or service.
12. **Minimize data:** do not copy identity documents, bank details, OTPs or complete private agreements into free-text case notes.

## 7. Customer groups and responsibility boundaries

| Contacting party | Typical subjects | Primary boundary |
|---|---|---|
| Property owner / workspace owner | Setup, inventory, listings, staff, rent, expenses, tenants | Organization permissions remain controlled by the owner's workspace |
| Organization staff | Assigned property operations, maintenance, collections and reports | Only resources and actions allowed by their active role/property scope |
| Tenant / occupant | Their tenancy, invoice, receipt, deposit, maintenance and documents | Verified identity plus exact tenancy/tenant relationship |
| Rental seeker / applicant | Listing accuracy, application, viewing, owner response and safety | Applicant's own application and permitted public data |
| Platform user | Account, security, billing, platform service and complaint | Platform support scope; no implicit customer-workspace access |
| External reporter | Suspected fraud, unsafe listing, abuse or unlawful content | Collect only enough evidence to assess and protect affected people |

A landlord's complaint against a tenant and a tenant's complaint against a landlord must be handled impartially. Nestora support is not a court, police investigator, property manager or tenancy adjudicator unless a separately approved contracted service expressly establishes a different role.

## 8. Supported intake channels

Potential channels may include:

- Authenticated in-product support form.
- Public contact form with abuse controls.
- Email address published by Nestora.
- Telephone/callback channel if a staffed service is approved.
- Marketplace listing-report workflow.
- Security/privacy reporting contact.
- Written communication from a regulator, court, law-enforcement body or provider.

The product owner must approve the channels actually offered, ownership, operating hours, accessibility, language coverage, service capacity and fallback process.

Every accepted channel must create or associate a case in the canonical case system. An inbox message, phone note or chat transcript must not remain the only record of an unresolved complaint.

For each channel record: channel ID, received-at timestamp, original message/reference, sender identity confidence, verified destination where applicable, consent/notice context, attachments, intake operator/system and correlation ID. Preserve the original content in its approved evidence store; render sanitized excerpts in support UI.

## 9. Intake record and minimum required fields

A new case should capture:

- Immutable case ID and human-readable reference.
- Received timestamp in UTC and display timezone.
- Channel and intake origin.
- Requester identity or anonymous/unknown classification.
- Contact destination and verification status, separately from the user's submitted text.
- Requester relationship: owner, staff, tenant, applicant, public reporter, provider, regulator or other.
- Category, subcategory, complaint flag and statutory-review flag.
- Concise customer-stated issue; do not convert allegations into established facts.
- Affected organization/resource IDs only where known and authorized.
- Impact, urgency and safety/security indicators.
- Preferred language and accessible-contact requirements where provided.
- Assigned queue, current owner and next action.
- SLA policy version and due timestamps only where an approved policy applies.
- Evidence references, event history, linked cases/incidents and resolution outcome.

Do not require a customer to know internal identifiers. Search and match using safe references, then confirm the match under authorization rules.

## 10. Identity and authority verification

Verification is action-specific. A customer can ask a general product question without proving ownership of a property. A request to disclose a private agreement, change a phone number, cancel an account, discuss another tenant's record or authorize a financial operation requires stronger checks.

### 10.1 Minimum process

1. Identify the requester and the relationship claimed.
2. Authenticate through the normal account/session flow when available.
3. Resolve the exact organization, property, tenancy, applicant or billing relationship server-side.
4. Check the user's current role, assignment and scope.
5. For sensitive changes, require the documented step-up or separate workflow.
6. Record verification method and result, not passwords, OTP values or recovery secrets.
7. If identity cannot be verified, provide safe general guidance and a secure recovery path; do not disclose whether another person's account or tenancy exists.

### 10.2 Never accept as sufficient proof by itself

- Knowledge of a phone number, email, property address or case ID.
- A screenshot of an app or payment page.
- An unverified email claiming to be an owner, tenant or employee.
- An incoming phone number matching a stored number without the approved verification process.
- Possession of a payment reference that is not bound to the requester.
- A support agent's belief or prior conversation memory.

Account recovery and contact changes follow AUTHENTICATION.md. Support cannot override that process because a caller is urgent or persuasive.

## 11. Classification taxonomy

Every case receives one primary category and may have secondary tags.

| Primary category | Examples | Default specialist queue |
|---|---|---|
| Account and access | Registration, OTP, login, session, locked account | Account Support / Security for compromise |
| Workspace and roles | Invitation, membership, permissions, property access | Product Support; Authorization owner if policy defect |
| Property and inventory | Property, unit, availability, duplicate inventory | Product Support / Property Operations |
| Marketplace | Listing quality, search, application, viewing | Marketplace Support |
| Rental operations | Tenancy workflow, rent schedule, notice, maintenance | Product Support / relevant Operations |
| Payments and finance | Charge, receipt, allocation, refund, deposit, subscription | Finance Operations with Support coordination |
| Documents and signatures | Upload, access, agreement version, signing evidence | Product Support / Legal or Security if sensitive |
| Safety, fraud and abuse | Scam, threat, harassment, dangerous listing | Trust & Safety; urgent safety escalation |
| Privacy and data rights | Access, correction, deletion, objection, complaint | Privacy owner / Legal |
| Security | Account takeover, credential exposure, unauthorized access | Security incident owner |
| Service quality | Outage, data mismatch, delay, staff conduct | Support lead / incident commander |
| Legal or regulatory | Statutory grievance, authority notice, court order | Legal/grievance owner |
| SaaS subscription | Plan, entitlement, renewal, cancellation, platform invoice | Platform Finance / Subscription owner |

Changing a primary category must preserve the previous classification, actor, timestamp and reason.

## 12. Priority and severity model

Do not confuse a customer's emotional intensity with verified impact. Triage based on safety, scope, data sensitivity, financial exposure, user impact and time-sensitive obligations.

| Priority | Indicative condition | Required handling |
|---|---|---|
| P0 — Critical | Imminent threat to life/safety; active broad data exposure; confirmed systemic account compromise; widespread financial integrity failure | Immediate emergency/security/incident escalation; ordinary queue processing is insufficient |
| P1 — Urgent | Credible targeted threat/fraud; single-account takeover; private-data disclosure; duplicate/incorrect high-impact charge; critical rental workflow blocked with immediate consequence | Priority specialist assignment and active owner; assess legal/provider deadlines |
| P2 — High | Material financial discrepancy, repeated service failure, inaccessible essential workflow, unresolved complaint with significant impact | Expedited investigation and supervisor visibility |
| P3 — Normal | Standard product defect, non-urgent payment enquiry, routine rental/application issue | Standard approved queue |
| P4 — Low | General information, suggestion, cosmetic issue or feature request | Normal backlog or self-service response |

These are operational categories, not customer response-time commitments. Final priority thresholds, coverage, clock rules and staffing must be approved. A customer safety report must never be downgraded merely because it is unverified; mark it as an allegation, protect people, preserve evidence and investigate proportionately.

## 13. Immediate safety and emergency handling

If a message indicates imminent risk of violence, self-harm, abuse, unsafe premises, fire, medical emergency or another immediate threat:

1. Do not leave the report in a general support queue.
2. Follow the approved emergency/safety escalation playbook and contact emergency services where policy and law require it.
3. Do not imply that Nestora is an emergency response service or that a support message has summoned help.
4. Capture the minimum necessary location/contact information for safe escalation.
5. Restrict access to the case and attachments to the designated safety/legal/security responders.
6. Preserve original evidence, timestamps and communication attempts.
7. Avoid confronting an alleged perpetrator or exposing the reporter's identity.
8. Record what action Nestora actually took, by whom and when.

The product must show an appropriate emergency disclaimer and local emergency guidance only after Legal and Trust & Safety approve the wording and geography. Response capacity must never be implied when it is not staffed.

## 14. Triage and first-response procedure

The assigned triage owner must:

1. Confirm the case is not a duplicate of an active case, incident or statutory filing.
2. Check safety, security, privacy, fraud and legal escalation indicators before routine troubleshooting.
3. Verify the requester enough for the requested disclosure/action.
4. Identify the correct source-of-truth domain and exact resource scope.
5. Classify the case and set priority with a brief rationale.
6. Assign a queue and accountable owner.
7. Identify the next action, dependency and review time.
8. Send an acknowledgement that accurately states receipt and next steps.
9. Request only specific missing information through a secure channel.
10. Link related cases without exposing one customer's information to another.

If the report is outside Nestora's responsibility, explain the boundary, provide a safe referral where appropriate and record the disposition. Do not discard the case merely because another party may be responsible.

## 15. Case ownership and queues

A queue is not an owner. Every in-progress case needs a named accountable person or a clearly monitored triage role with an explicit handoff.

Recommended logical queues:

- General Product Support.
- Account and Workspace Access.
- Marketplace and Application Support.
- Owner and Property Operations.
- Tenant Support.
- Finance and Payment Operations.
- SaaS Subscription Support.
- Trust & Safety.
- Security and Privacy.
- Legal / Statutory Grievance.
- Incident Response.

The queue names are logical target roles. Do not create role grants or imply current staffing from this list.

### Handoff requirements

The sending owner must provide: customer issue in neutral language, verified identity/scope, facts checked, evidence links, actions already taken, unresolved questions, customer commitments, priority, due/review time and reason for transfer.

The receiving owner must accept the handoff or return it with an explicit reason. A handoff must not silently reset the age of the case or restart a statutory clock.

## 16. SLA and time-limit governance

Nestora must maintain separate concepts:

- **Acknowledgement target:** time to confirm receipt.
- **First substantive response target:** time to provide meaningful triage, not an automated receipt.
- **Next-update target:** time by which the customer receives an update even if no final answer exists.
- **Resolution target:** target for completing the requested service, subject to dependencies and complexity.
- **Statutory deadline:** a legally prescribed obligation applicable to the specific entity, role, complaint and jurisdiction.
- **Provider deadline:** a deadline imposed by bank, gateway, card network, telecom or other provider process.

Do not collapse these into one SLA.

### 16.1 Clock policy

Before enabling an SLA timer, approve:

- Calendar basis: elapsed hours, business hours, weekends and public holidays.
- Timezone and daylight/calendar rules.
- Start event (receipt, successful intake or formal statutory submission).
- Stop/pause events and allowed reasons.
- Treatment of customer-waiting, provider-waiting, legal hold and incident states.
- Reopen and transfer behavior.
- Deadline calendar version and policy owner.
- Breach alerts, escalation and evidence.

A statutory clock must not be paused because the customer is waiting, a queue is busy or a case was reassigned unless current law and counsel-approved procedure expressly permit it. Do not infer a statutory deadline from an internal support target.

### 16.2 Safe initial policy

Until the schedule is approved, show internal due/review reminders only as non-contractual operational targets. Do not publish numerical response or resolution promises, and do not suppress an applicable legal deadline because an internal timer is unset.

## 17. Escalation framework

| Escalation | Trigger | Accountable destination |
|---|---|---|
| Team lead | Repeated contact, unresolved dependency, missed internal target, conduct concern | Support lead |
| Finance | Charge/refund/allocation/settlement/deposit/subscription accounting discrepancy | Finance Operations |
| Trust & Safety | Fraud, harassment, unsafe listing, exploitation, impersonation, content abuse | Trust & Safety owner |
| Security incident | Account compromise, unauthorized access, exposed credential, cross-tenant disclosure | Security incident commander |
| Privacy | Data-rights request, unauthorized processing allegation, sensitive disclosure | Privacy owner / Legal |
| Legal/statutory | Consumer/intermediary grievance, court/regulator notice, legal threat, jurisdictional dispute | Legal / designated grievance owner |
| Product/Engineering | Reproducible bug, data corruption, systemic workflow failure | Product owner / engineering incident lead |
| Executive/platform | Material platform-wide harm, prolonged outage, high-risk public escalation | Designated executive incident owner |

Escalation does not remove the original case owner until the receiving owner accepts. Keep customer communication coordinated through one named contact unless a safety or legal protocol requires otherwise.

## 18. Customer communication standard

Every customer-facing message must be:

- Clear, respectful, neutral and free from blame.
- Specific about what has been verified versus what is alleged or unknown.
- Honest about the owner, next step and next update.
- Free from internal permission keys, stack traces, secrets, provider payloads and other customers' data.
- Consistent with approved language and accessibility requirements.
- Preserved with template/version, channel, sender, recipient, sent time and provider delivery status where available.

### 18.1 Acknowledgement is not resolution

An acknowledgement may confirm:
- case reference;
- date/time received;
- category or a neutral summary;
- current owner/queue where appropriate;
- information required;
- next update expectation if approved;
- emergency contact boundary where relevant.

It must not say a refund is approved, payment is confirmed, a listing is fraudulent, a legal deadline is met or a complaint is resolved unless authoritative evidence supports that statement.

### 18.2 Updates and silence

When an investigation is pending, send a meaningful update at the approved cadence. State the dependency (for example, provider trace or engineering reproduction) without disclosing restricted data. If there is no new finding, say so and identify the next review point rather than sending misleading progress.

### 18.3 Customer commitments

Any promised action, date or callback must be represented as a case task with owner and due time. Agents must not promise delivery by another team or provider without confirming capacity/authority.

## 19. Financial and payment complaint workflow

Payment support must use authoritative records and preserve the unknown-outcome state.

### 19.1 Payment status enquiry

1. Verify the requester and relationship to the payer, invoice or payment.
2. Resolve the exact payment intent/attempt/receipt through an authorized service.
3. Distinguish created order, checkout opened, provider attempt, captured receipt, allocation, refund, settlement and bank credit.
4. Compare the provider's canonical state with Nestora's immutable records.
5. Explain only the status supported by evidence.
6. If unresolved, create a Finance investigation linked to the payment reference and provider trace.

A browser redirect, screenshot, bank SMS copied into chat or user statement is not by itself proof of confirmed capture or settlement.

### 19.2 Unknown outcome

When a charge or refund may have succeeded but confirmation is missing:
- Keep the operation in its outcome-unknown state.
- Do not ask the customer to retry in a way that may create a duplicate charge.
- Do not issue a second refund or create a second provider operation blindly.
- Run the documented provider query, webhook/inbox replay and reconciliation procedure.
- Inform the customer that the result is being verified; do not promise that funds are present or absent.
- Escalate to the payment operator under PAYMENT-FLOWS.md and PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md.

### 19.3 Refund requests

Support may explain the documented refund policy and collect a request. It must not approve or execute a refund unless the specific role, permission, approval and separation-of-duties policy authorizes it. Finance verifies refundable value, original payment, allocations, prior refunds, chargebacks and provider restrictions. A request accepted by the gateway is not proof that funds reached the customer's account.

### 19.4 Offline payment claims

For cash, bank transfer or directly collected UPI:
- Keep reported, evidence-submitted, verified and posted/confirmed states distinct.
- Verify through the designated owner/Finance process.
- Do not treat a screenshot as bank confirmation.
- Preserve maker/checker evidence when required.
- Never post a second receipt to resolve a support complaint.

### 19.5 Subscription complaints

Nestora SaaS subscription charges are distinct from tenant rent payments. Route platform plan, renewal and entitlement complaints to Platform Finance/Subscription Operations. Never allocate platform subscription payments to landlord rent invoices or expose unrelated customer rent records during investigation.

## 20. Landlord–tenant and rental disputes

Support can clarify how Nestora recorded a workflow and help users use the product. It must not decide legal entitlement or change a tenancy record to favor one party.

Examples:

- Rent balance disagreement: link the tenant's invoice, payment receipts, allocations, credit/refund and owner ledger view; have the record owner/Finance resolve a source discrepancy.
- Deposit deduction complaint: preserve the original deductions and evidence, route to the responsible owner/authorized operations workflow and record each party's position separately.
- Agreement interpretation: provide the relevant version only to an authorized party; refer legal interpretation to qualified counsel.
- Maintenance disagreement: distinguish request creation, assignment, work evidence, completion and acceptance; do not mark work completed merely to close a complaint.
- Unauthorized occupant/property access allegation: escalate safety/legal concerns and avoid disclosing another person's personal information.
- Owner/tenant harassment or discrimination: refer to Trust & Safety/Legal and follow safety handling.

Never merge the two parties' private case notes, evidence or contact details. Each party may receive only information they are authorized to see.

## 21. Marketplace reports, fraud and Trust & Safety

For a listing/applicant/owner report:

1. Capture the reported listing/account and a specific allegation.
2. Preserve public URL, listing/version snapshot, report timestamp and submitted evidence.
3. Protect reporter identity and prevent unnecessary disclosure to the reported party.
4. Triage imminent safety or credible fraud threats as urgent.
5. Route moderation decisions to the Trust & Safety role under ADMIN-GOVERNANCE.md.
6. Apply only authorized, reasoned and scoped moderation actions with review/expiry where applicable.
7. Notify affected parties to the extent permitted and without revealing confidential reporter data.
8. Provide the approved appeal channel and preserve the original action/evidence.
9. Keep moderation outcome separate from a support ticket's resolution state.

Support Agents may collect facts and coordinate communications; they do not independently suspend accounts, hide listings or decide appeals unless their separate permission explicitly authorizes that action.

## 22. Privacy requests and data-handling complaints

Any request to access, correct, erase, withdraw consent, object, restrict or complain about processing must be flagged for the Privacy owner. Do not treat it as ordinary product support.

The Privacy owner must:
- identify the applicable legal regime and Nestora's role for the specific processing;
- authenticate the data principal proportionately;
- resolve the exact data subject and relevant records;
- distinguish access/correction/deletion from account closure and business-record retention;
- check active legal holds, financial/accounting obligations and third-party dependencies;
- use the approved rights workflow and track each downstream processor/backup obligation;
- document response, exceptions, reasons and evidence;
- keep statutory deadlines separate from internal support targets.

Do not promise immediate deletion of immutable financial/audit records or claim a deletion is complete while active copies or required backup tombstones remain. See DATA-LIFECYCLE.md and LEGAL-AND-COMPLIANCE-CHECKLIST.md.

## 23. Statutory and regulatory grievance handling

A complaint is not automatically a statutory grievance merely because the customer uses the word "grievance". Conversely, a case must not be kept in ordinary support where the law requires a designated grievance officer, nodal contact, complaint register, disclosure, escalation or response process.

For each product/business model and jurisdiction, Legal must determine:

- Nestora's legal entity and precise role (service provider, marketplace, intermediary, e-commerce operator, data fiduciary/processor, payment-related participant or another classification).
- Which law, rule, notification, regulator direction and version applies.
- Whether the complainant and subject matter fall within its scope.
- Required officer designation and published contact details.
- Required acknowledgement, response, resolution, appeal or escalation timeline.
- Permitted receipt channels, record format and mandatory information.
- Required reporting, regulator response and record-retention duties.
- Whether a separate process applies to consumer, privacy, intermediary, payment, telecom, property or employment matters.

### 23.1 Control requirements

- Keep a statutory-grievance flag and legal classification record separate from a generic support category.
- Record received date/time and preserve the original complaint unchanged.
- Route immediately to the designated legal/grievance owner.
- Calculate deadline from counsel-approved rules and a versioned calendar; never derive a statutory period from an internal SLA.
- Alert the accountable owner before the due date using approved escalation.
- Preserve acknowledgement and final response proof.
- Record appeal/escalation instructions if required.
- Never mark a statutory grievance complete solely because the customer support ticket is closed.

LEGAL-AND-COMPLIANCE-CHECKLIST.md is the issue-spotting register. It does not replace current advice from qualified Indian counsel. No numerical statutory response period is asserted in this runbook.

### 23.2 Consumer Protection (E-Commerce) Rules — conditional operational clock

For a covered e-commerce entity, the original Rule 4(4)–(5) of the Consumer Protection (E-Commerce) Rules, 2020 requires a grievance officer, acknowledgement within 48 hours and redressal within one month from receipt. Do not apply these periods to every Nestora ticket: Legal must issue a written applicability decision for each relevant legal entity, activity, supplier/marketplace role, consumer and complaint category.

**Effective-date change:** the Consumer Protection (E-Commerce) (Amendment) Rules, 2026, G.S.R. 789(E) dated 9 September 2026, commence on **1 January 2027**. From that date, amended Rule 4(5) additionally requires the officer to provide the complainant a copy of the complaint as recorded by the officer; amended Rule 4(7) makes National Consumer Helpline convergence partnership mandatory for covered e-commerce entities. Until then, the original Rule 4(7) best-efforts wording applies. See `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md`.

For each potentially covered complaint:
- preserve source receipt time, authoritative entity receipt time and system ingestion time separately;
- route `under_review` cases to Legal immediately; do not silently treat them as not applicable;
- calculate the 48-hour and one-calendar-month deadlines only from the approved, versioned legal policy and receipt trigger;
- keep original complaint and officer-recorded complaint snapshot immutable and distinct;
- record acknowledgement, recorded-copy delivery (from 1 January 2027 where applicable), redressal decision/action and final response evidence;
- do not pause/reset statutory clocks for assignment, handoff, customer/supplier waiting, provider delay, payment investigation or ordinary ticket closure;
- keep internal warning targets in the internal SLA domain; never label them statutory;
- keep statutory grievance lifecycle open independently of generic support ticket lifecycle.

The officer must be formally appointed by the covered legal entity. A Support Agent or Super Admin is not automatically the statutory officer. NCH partnership/integration, public disclosure, external complaint ingestion and seller-side workflows remain gated by Legal, Security, Privacy and Operations approvals.

**No numeric statutory period is asserted for another legal regime by this subsection.** Intermediary, privacy, payment, telecom, property, employment and regulator processes require separate legal classification and policy. No Nestora coverage or compliance is claimed by this documentation.

### 23.3 IT Intermediary Rules — conditional grievance and urgent-content process

Where qualified counsel determines that a Nestora legal entity/service is an intermediary, operate a separate Rule 3(2) process. Do not apply these deadlines to every listing report or support ticket without a documented legal/content classification.

- Rule 3(2)(a)(i): the appointed intermediary Grievance Officer acknowledges covered complaints within 24 hours and resolves them within seven days from receipt.
- Rule 3(2)(a)(ii): the Grievance Officer must receive and acknowledge orders, notices or directions issued by the Appropriate Government, a competent authority or a court of competent jurisdiction. The clause states no numeric acknowledgement period; record source, receipt and acknowledgement, but do not invent a statutory timer.
- The first proviso to Rule 3(2)(a)(i) requires action as expeditiously as possible and resolution within 36 hours of reporting only for requests to remove information/links relating to Rule 3(1)(b), excluding sub-clauses (i), (iv) and (xi).
- Rule 3(2)(b) requires the intermediary to take all reasonable and practicable measures to remove or disable access within two hours of receipt of a complaint by an individual or a person on their behalf about content prima facie exposing the individual's private area, showing full/partial nudity or a sexual act/conduct, or electronically impersonating the individual, including artificially morphed images.

The two-hour rule is an urgent removal/disablement action, not a general two-hour resolution period. The 36-hour rule is limited to its exact statutory subset. Neither replaces the 24-hour acknowledgement and seven-day resolution duties for an applicable intermediary grievance. Keep all IT Rules clocks separate from Consumer E-Commerce Rules Rule 4/Rule 6 clocks, internal support SLAs and generic moderation targets. Record the legal entity, officer, report/receipt basis, classification, included/excluded category, action, evidence, timestamp and outcome. Provide a monitored intake and escalation path that can meet the applicable statutory period; a product feature flag is not a reason to ignore a real-world complaint.

Also keep three adjacent IT Rules controls distinct from these grievance clocks:

- A qualifying court order or reasoned written intimation from an appropriately authorised Government/agency officer can trigger Rule 3(1)(d): remove/disable access as early as possible and no later than **three hours after actual knowledge**. For a written intimation, verify the officer was authorised by written order and meets the prescribed rank (Joint Secretary/equivalent, or Director/equivalent where no officer at that rank is appointed; for police administration, each officer must be not below DIG rank and especially authorised by the Appropriate Government). Verify that the intimation specifies the legal basis/statutory provision, nature of unlawful act and exact URL/identifier/electronic location. Preserve the instrument and the validation evidence before treating a report as this order type.
- Rule 3(1)(g) requires preservation of information and associated records removed/disabled under the specified Rule 3(1)(d), voluntary Rule 3(1)(b) and Rule 3(2) circumstances for **180 days**, or longer where lawfully required. Preserve exact object versions and associated evidence; ordinary retention/deletion or account closure must not purge it early.
- Rule 3A provides a Grievance Appellate Committee route. Track appeals, decisions and compliance reports separately from the original grievance. The appeal process from filing to decision must be conducted digitally through an online dispute resolution mechanism. Rule 3A(3) provides a 30-day filing period from receipt of the Grievance Officer communication; obtain counsel advice on the trigger for an unresolved case without such communication. The Committee's 30-calendar-day endeavour is not an extension of the intermediary's original deadline.

G.S.R. 120(E) is dated 10 February 2026 and came into force on 20 February 2026. See `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md` §2.4 and its official source links. No Nestora intermediary status or legal coverage is presumed by this operating procedure.

## 24. Account security and suspected compromise

For a suspected account takeover or credential/session exposure:

- Stop routine account troubleshooting and invoke the relevant Security runbook.
- Avoid sending sensitive account details to an unverified contact channel.
- Do not disclose login history, phone/email existence or security settings beyond the approved identity process.
- Use established session revocation, recovery, contact-change and MFA procedures; Support must not create an ad hoc password reset.
- Preserve relevant authentication/security event IDs, timestamps and action evidence.
- Notify the customer using a verified safe channel when Security/Legal approves.
- Link the support case to the incident record; the incident commander owns technical containment and impact assessment.

A support case is not the security incident record and cannot replace incident severity, containment, notification and post-incident review.

## 25. Evidence, attachments and chain of custody

Evidence may include user-submitted screenshots, documents, provider references, request IDs, notification IDs, audit-event IDs, redacted logs, listing snapshots and written statements.

Requirements:

1. Preserve original evidence bytes in approved private storage where retention is justified.
2. Record uploader/source, received time, file hash, size, media type, scan result and case linkage.
3. Malware-scan and validate files before privileged staff download or preview.
4. Keep private attachments out of public listing storage and ordinary email.
5. Redact secrets, OTPs, credentials, full bank/card identifiers and unrelated personal information.
6. Restrict access by case and evidence sensitivity.
7. Record each privileged read, download, export, share, replacement or deletion.
8. Preserve original version and append a new version when redaction or annotation is needed.
9. Apply legal hold before deletion when directed by Legal.
10. Keep evidence retention aligned with DATA-LIFECYCLE.md and FILE-STORAGE.md.

An agent's summary is not a replacement for the original provider or system record. Do not alter screenshots or files and present them as original evidence.

## 26. Internal notes, customer messages and case event history

Keep three distinct streams:

- **Customer-visible conversation:** messages deliberately sent to the requester or approved participants.
- **Internal case notes:** operational analysis, assignment, triage and next actions, restricted to authorized roles.
- **Immutable audit/domain events:** authoritative record of access, approval, payment, tenancy, moderation or security action.

Internal notes must be factual, relevant, professional and attributable. Avoid speculative accusations, unnecessary personal data, secrets or commentary that would be unsafe if disclosed under a valid access request or legal process.

Editing or redacting a case message must preserve the original event and a reasoned audit trail according to the approved retention/legal policy.

## 27. Duplicate, linked, merged and reopened cases

- Detect likely duplicates using safe matching signals, not only subject text.
- Link duplicates to a canonical case and preserve each original received timestamp, channel and statutory classification.
- Never merge separate complainants' private conversations or expose one party's details to another.
- A security incident, statutory grievance or provider dispute may be linked but must keep its own lifecycle.
- Reopen a resolved case when the same issue persists, new evidence changes the outcome or the customer contests the closure under policy.
- Preserve original resolution and append the reopen reason, actor and new owner.
- A new unrelated issue should receive a new case linked by relationship, not be appended to an old case to hide age or volume.

The canonical ticket states are defined in STATE-MACHINES.md §8.6. This runbook does not introduce a competing state machine.

## 28. Resolution, closure and customer confirmation

A case may be marked **resolved** only when the owner records:

- issue summary and verified facts;
- root cause or reason the cause could not be established;
- action taken and exact source-of-truth record changed, if any;
- approving/executing actor and linked workflow reference;
- customer explanation and communication evidence;
- outstanding dependency, if any;
- linked incident, finance, moderation, legal or privacy record;
- reopen/appeal instructions where applicable.

Use **closed** only after the approved closure condition is satisfied. Silence from the customer is not automatically proof of satisfaction. An unresolved statutory grievance, provider dispute, security incident or open financial workflow must not be treated as complete because the support conversation was closed.

## 29. Service recovery and goodwill

Service recovery may include an explanation, correction of a product defect, restored access through the approved workflow, fee review, apology, service credit or refund where policy permits.

Before offering a financial remedy:
- identify the legal contracting entity and supplier;
- determine whether the amount is a Nestora SaaS fee, owner rent, deposit, provider charge or another party's money;
- use the appropriate Finance/owner approval workflow;
- record reason, amount, currency, tax treatment and authority;
- prevent duplicate credit/refund;
- preserve original invoices, receipts and ledger records;
- communicate conditions and actual processing state.

A Support Agent cannot promise or post a goodwill payment because a case has remained open for a long time. Any compensation policy, cap, tax/accounting treatment and approval matrix requires explicit Product/Finance/Legal approval.

## 30. Customer-facing templates and message catalogue

Templates must be versioned, localized, reviewed and assigned an owner. Use placeholders with strict server-side allow-lists; never render raw customer input as trusted HTML.

Required template families:

| Template | Required content |
|---|---|
| Receipt acknowledgement | Case reference, receipt timestamp, neutral summary, next step |
| More information needed | Exact missing facts, secure submission path, why needed |
| Assigned / transferred | New owner/team and unchanged case reference |
| Investigation update | Verified findings, unresolved dependency, next update |
| Payment status unknown | State is being verified; do not retry blindly; safe next step |
| Refund status | Requested/approved/submitted/processing/succeeded/failed/unknown distinctions |
| Resolved | Action taken, linked record where shareable, reopen path |
| Closed | Closure basis, appeal/reopen path where applicable |
| Safety escalation | Safe communication and emergency boundary approved by Legal/Trust & Safety |
| Privacy request received | Receipt and privacy-owner routing without prejudging legal rights |
| Statutory grievance acknowledgement | Exact legally reviewed wording, reference and required contact/timeline |
| Moderation action / appeal | Permitted reason, scope, review process and appeal route |
| Service outage | Confirmed impact, mitigation, next update and no unsupported restoration promise |

No template may invent a statutory designation, legal deadline, emergency service, refund entitlement or support operating hour.

## 31. Notifications and contact preferences

Use NOTIFICATIONS.md for delivery, retries, preferences and provider callbacks.

- Send case updates only to verified or otherwise approved destinations.
- Use the user's communication preference and approved locale where applicable.
- Keep sensitive financial, identity and safety information out of push/SMS previews.
- Distinguish submitted, provider-accepted, delivered and failed message states.
- Do not let notification delivery failure erase a case action or statutory receipt.
- Record the canonical case event first, then enqueue the notification through the durable outbox pattern.
- Provide a safe in-product way to review important communications where the product supports it.
- Avoid duplicate messages on retries through event/template idempotency.

## 32. Accessibility and language access

Support workflows and templates must follow design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md and LOCALIZATION-AND-I18N.md.

At minimum:
- Forms must support labels, keyboard operation, focus, readable errors and screen-reader announcements.
- Do not use color alone for priority, status or safety.
- Provide accessible attachment and alternate-contact paths where operationally supported.
- Capture preferred language only as needed and do not assume language from name, location or device.
- Do not translate legal/financial wording through unreviewed machine output and represent it as authoritative.
- Preserve original-language complaint text alongside reviewed translations.
- Offer a human escalation path for accessibility barriers when staffed and approved.

English and Hindi service levels, translation coverage and interpreter arrangements are product/staffing decisions, not implied by the localization specification.

## 33. Support access, customer data and no-impersonation rule

ADMIN-GOVERNANCE.md §7 and AUTHORIZATION.md own the access model. This runbook does not grant support agents new permissions.

Default posture:
- No generic impersonation, password disclosure or silent session substitution.
- Assigned-case access only.
- Ticket metadata and customer-submitted context by default.
- Deeper customer-resource access requires a separate case-bound, purpose-bound, read-only grant with exact organization/resource scope, requester, approver, expiry and audit.
- Every access must re-check grant status and scope at request time.
- Sensitive documents, identity files, bank details, raw provider payloads and unrelated tenant records remain excluded unless a separate approved workflow permits the minimum necessary access.
- Revoke grant on expiry, case closure/reassignment, consent withdrawal where required, role loss, incident or approver decision.
- Customer data access must be visible in the audit trail and reviewed.

A customer-provided support screenshot is not permission to open the underlying account or workspace.

## 34. Case data model and integrity requirements

The final relational schema must align to DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md. Suggested logical records include:

- **SupportCase:** ID, human reference, requester principal/relationship, channel, category, priority, complaint/statutory flags, status, owner/queue, timestamps and policy version.
- **SupportParticipant:** case, actor, relationship, visibility and verified contact reference.
- **SupportMessage:** case, sender, visibility, content reference, template version, sent/delivery metadata and immutable creation time.
- **SupportCaseEvent:** append-only event type, actor, timestamp, reason, old/new state and correlation ID.
- **SupportAssignment:** owner/queue, assignment start/end, handoff reason and acceptance.
- **SupportTask:** action, owner, due/review time, completion evidence and dependency.
- **SupportEvidence:** private object reference, hash, scan state, classification, source, uploader and retention/hold linkage.
- **SupportSlaInstance:** versioned target, clock basis, start/pause/resume/breach events and legal-vs-internal classification.
- **SupportAccessRequest / SupportAccessGrant:** references the governance grant model; not a second authorization system.
- **SupportLink:** typed relationship to organization, listing, applicant, tenancy, invoice, payment, refund, subscription, incident, moderation action or statutory register.

Integrity requirements:
- Case IDs and public references are non-guessable; possession grants no access.
- Organization/resource links are validated against a case and requester relationship.
- Case state transitions are validated server-side and transactionally.
- Event history is append-only; edits are corrective events with attribution.
- Assignment and SLA changes cannot reset received time or hide overdue cases.
- A statutory record cannot be silently downgraded to ordinary support.
- Attachments use private storage with tenant/case authorization.
- All high-risk access, export, grant, reassignment, deletion and closure actions are audited.
- Deduplication and retries are idempotent.
- Retention and legal holds override normal deletion timers.

Do not add schema fields or migrations solely because they appear in this target model. Reconcile final decisions in the canonical schema and migration plan first.

## 35. API and permission integration

API-ROUTES.md specifies both authenticated requester self-service routes and separate platform-agent routes. The requester routes do not grant platform access; they are scoped to the current authenticated requester:

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | /me/support-cases | Authenticated requester ownership | List own cases |
| POST | /me/support-cases | Authenticated requester ownership | Create own case; server derives requester and initial workflow values |
| GET | /me/support-cases/{caseId} | Authenticated requester ownership | Read customer-safe case projection |
| GET | /me/support-cases/{caseId}/messages | Authenticated requester ownership | Read customer-visible messages only |
| POST | /me/support-cases/{caseId}/messages | Authenticated requester ownership | Send customer-visible reply; idempotent |
| POST | /me/support-cases/{caseId}/reopen | Authenticated requester ownership | Request reopen from resolved only under policy |
| GET | /platform/support-tickets | platform.support.read | List assigned/authorized cases |
| GET | /platform/support-tickets/{ticketId} | platform.support.read | Read case |
| POST | /platform/support-tickets/{ticketId}/assign | platform.support.assign | Assign case |
| POST | /platform/support-tickets/{ticketId}/access-requests | platform.support.access_request | Request narrow temporary support access |
| POST | /platform/support-access-grants/{grantId}/revoke | platform.support.access_revoke | Revoke a support grant |

The route list is a specification, not evidence the endpoints exist in code. Do not silently expand its permission model.

The requester routes above are the proposed authenticated self-service baseline. Anonymous/public intake, email/phone ingestion, guest applicant case access, proxy/participant access, statutory-grievance register, secure evidence upload, case tasks, escalation, appeal and SLA reporting remain gated and require API owner review, exact command-specific permissions, abuse controls, DTOs, authorization tests and versioning. Do not invent umbrella permissions such as support.manage.

Every support API must:
- derive actor and security plane from the authenticated server context;
- enforce assigned-case and resource scope server-side;
- conceal unrelated cases where the API contract requires it;
- validate all message, attachment and state-transition inputs;
- rate-limit anonymous/public intake and prevent enumeration;
- record correlation IDs and audit events;
- use idempotency for retryable create/submit commands;
- return only fields the caller may see;
- never return raw internal notes to customers;
- re-check support grants on every scoped customer-data request.

## 36. Reporting and quality controls

Operational reports should include:
- inbound case volume by channel/category/priority;
- backlog age and unassigned cases;
- first-response and next-update performance against approved targets;
- resolution and reopen rates;
- handoff count and queue wait;
- customer follow-up/recontact rate;
- complaint and statutory-grievance ageing;
- payment/refund investigation ageing;
- safety/security/privacy escalation volumes;
- evidence completeness and access-grant expiry/revocation;
- template delivery outcomes;
- recurring product defects and root causes.

Metrics must disclose time window, timezone, scope, policy version, missing-data status and as-of/generated time. Do not rank individual agents using raw ticket counts without workload, complexity, quality and fairness context.

Do not infer customer satisfaction from silence, ticket closure or product analytics. A survey response is an opinion signal, not authoritative evidence that a business issue was fixed.

## 37. Audit, monitoring and abuse detection

Audit at least:
- case creation, classification changes and statutory flag changes;
- assignment, handoff, priority and owner changes;
- internal note and customer-message creation/redaction;
- evidence upload, read, download, export, deletion and legal hold;
- support access request, approval, start, every sensitive resource read, scope change, expiry and revocation;
- refund/credit/financial action requests and linked approvals;
- moderation, appeal and safety escalation;
- case resolution, closure, reopen and merge/link;
- administrative access, bulk search and failed authorization attempts.

Monitor:
- queue backlog and intake pipeline health;
- unassigned high-priority cases;
- internal and statutory deadline risk;
- repeated access-denial or enumeration patterns;
- unusual cross-organization search/access;
- evidence malware/scan failures;
- notification failure for critical case events;
- SLA timer drift and clock/calendar misconfiguration;
- duplicate case/message creation;
- unexpected case closure/reopen patterns.

Support telemetry must not include raw message bodies, identity documents, OTPs, passwords, bank details or unrestricted attachment contents. See OBSERVABILITY.md and AUDIT-LOGGING.md.

## 38. Data retention, legal hold and deletion

Support content may contain sensitive personal, rental, financial and safety information. Retention must be purpose-specific, not indefinite by default.

- Define separate retention for case metadata, messages, evidence, delivery metadata, access grants and audit events.
- Minimize and redact unnecessary personal data at intake.
- Apply legal holds to the exact related records and preserve hold actor, authority, scope, reason and release.
- Deletion must invalidate user-facing access and private object references, then follow approved storage, processor and backup-tombstone behavior.
- Preserve financial, security and statutory evidence only to the extent justified by an applicable legal/operational duty.
- Do not retain all attachments merely because a case may be reopened.
- Do not destroy original evidence or linked audit records while a valid hold is active.
- Close or anonymize personal data only after checking identity, active business relationships, statutory retention, dispute and legal hold.

DATA-LIFECYCLE.md and LEGAL-AND-COMPLIANCE-CHECKLIST.md own the final schedule and legal basis. Retention durations remain unapproved until documented by the accountable owner.

## 39. Tests and operational exercises

Before enabling support intake or privileged support access, test:

### Intake and identity
- Anonymous spam, rate limits and duplicate submissions.
- Authenticated owner, staff, tenant and applicant scope.
- Cross-organization/cross-tenant case enumeration.
- Unverified caller and account-recovery attempts.
- Safe refusal without revealing whether another user's resource exists.

### Lifecycle and ownership
- Every allowed/forbidden transition from STATE-MACHINES.md §8.6.
- Assignment, handoff acceptance, requeue and owner departure.
- Reopen without erasing original receipt/resolution history.
- Duplicate and linked cases with separate privacy boundaries.
- Case closure while support grant exists must revoke or block that grant.

### Privacy and security
- Customer cannot read internal notes or another participant's private message.
- Support agent cannot open customer data without active case-bound grant.
- Expired/revoked grant blocks the next request immediately.
- Sensitive read, download, export and scope change produce audit evidence.
- Attachment malware, invalid type, oversized file, path traversal and signed URL leakage.
- No password, OTP, token, bank/card secret or raw provider payload in logs/templates.

### Finance and legal workflow
- Unknown payment/refund cannot trigger blind retry or false success communication.
- Refund requests cannot bypass Finance approval or duplicate an existing refund.
- Owner rent, tenant payment, deposit and Nestora subscription are not cross-allocated.
- Statutory grievance flag and deadline cannot be cleared by ordinary case closure.
- Legal hold blocks deletion and is replayed after backup restore.

### Communications and operations
- Template version/locale, escaping and placeholder validation.
- Provider accepted vs delivered vs failed status distinction.
- Failed notification does not remove case event.
- P0/P1 routing and escalation drills with actual staffed contact.
- SLA clock behavior for weekends, holidays, pauses, reopen and timezone boundaries.
- Accessibility keyboard/screen-reader checks and reviewed translations.

Tests must run against the real authorization and transaction boundaries, not only mocked UI components. Evidence belongs in the implementation PR and release record.

## 40. Implementation sequence and go-live gates

Recommended delivery order:

1. **Policy decisions:** legal applicability, channel scope, staffing, service hours, grievance roles, priority model, clock rules, retention and escalation contacts.
2. **Canonical data model:** case, event, assignment, message, evidence, task, links and policy-version references; reconcile database constraints.
3. **Authorization:** assigned-case access, requester relationship, internal/customer visibility and support grant enforcement.
4. **Core lifecycle:** intake, deduplication, triage, assignment, handoff, resolve, close and reopen.
5. **Communication:** safe templates, locale selection, durable notifications and delivery evidence.
6. **Specialist workflows:** Finance, Trust & Safety, Security/Privacy and Legal handoffs; link external/provider processes.
7. **Reporting and monitoring:** queue, ageing, policy-versioned targets, statutory register and audit dashboards.
8. **Operational readiness:** staff training, runbook rehearsal, accessibility review, incident contacts, escalation tests and production sign-off.

### No-go conditions

Do not enable public support intake or promise service levels when:
- no accountable staffed owner or fallback exists;
- support channel ownership and privacy notice are unresolved;
- case access isolation and audit tests fail;
- legal/grievance applicability or designated contacts are unresolved for a regulated product surface;
- security/safety escalations have no monitored destination;
- the support system can expose internal notes or unrelated customer records;
- a payment complaint workflow can issue duplicate charges/refunds or misstate financial state;
- retention, legal hold and evidence handling are not defined;
- customer-facing templates make unsupported legal, financial or service promises.

Do not enable cross-organization customer-data access merely because a ticket UI has shipped. The separate governance grant and independent tests must pass.

## 41. Approval-gated decisions

| ID | Decision | Accountable owner | Required evidence |
|---|---|---|---|
| CS-DEC-001 | Which intake channels launch and who monitors each? | Product / Support | Channel inventory, owner and fallback |
| CS-DEC-002 | Support hours, holidays and languages | Product / Operations | Staffed coverage plan |
| CS-DEC-003 | Internal acknowledgement, first-response and update targets | Support lead | Capacity model and approved policy |
| CS-DEC-004 | Statutory grievance categories and designated officers | Legal | Current written applicability analysis |
| CS-DEC-005 | Applicable statutory deadlines and clock semantics | Legal | Rule/source version and reviewed calendar |
| CS-DEC-006 | Public grievance contact and disclosure wording | Legal / Product | Approved publication copy |
| CS-DEC-007 | Priority/severity thresholds and P0/P1 rota | Support / Trust & Safety / Security | Staffed escalation schedule |
| CS-DEC-008 | Safety and emergency referral protocol | Trust & Safety / Legal | Jurisdiction-aware approved playbook |
| CS-DEC-009 | Customer identity verification by action | Security / Support | Threat/risk assessment and tested policy |
| CS-DEC-010 | Support access grant scope, duration and approvers | Security / Platform Governance | ADMIN-GOVERNANCE approval and audit tests |
| CS-DEC-011 | Whether any customer-assisted view mode is allowed | Security / Product / Legal | Separate ADR; default remains disabled |
| CS-DEC-012 | Case evidence and message retention | Privacy / Legal | Approved schedule and hold model |
| CS-DEC-013 | Public intake attachments and file limits | Security / Product | Malware, storage and abuse review |
| CS-DEC-014 | Customer-visible participant and proxy rules | Product / Legal | Identity/authority policy |
| CS-DEC-015 | Refund/goodwill authority and approval limits | Finance / Legal | Maker-checker and accounting policy |
| CS-DEC-016 | Owner–tenant dispute boundaries and referrals | Legal / Operations | Contractual and jurisdictional review |
| CS-DEC-017 | Moderation appeal path and customer notices | Trust & Safety / Legal | ADMIN-GOVERNANCE alignment |
| CS-DEC-018 | Privacy-rights intake and identity proof | Privacy / Legal | DATA-LIFECYCLE alignment |
| CS-DEC-019 | SLA reporting and customer-visible progress | Support / Product | Metric definitions and freshness |
| CS-DEC-020 | Support vendor, call recording and processor arrangement | Legal / Security / Privacy | Contract, notice, access and deletion review |
| CS-DEC-021 | Customer satisfaction survey and complaint quality review | Product / Support | Non-coercive collection and purpose |
| CS-DEC-022 | Final support schema and exact route/permission additions | Backend / Security | DB/API review and negative tests |

No decision above is implicitly approved by creating this document.

## 42. Support operating checklist

### At intake
- [ ] Case reference and original received timestamp recorded.
- [ ] Requester relationship and verification confidence recorded.
- [ ] Safety/security/privacy/statutory indicators screened.
- [ ] Category, priority, queue and owner assigned.
- [ ] Evidence stored privately and linked.
- [ ] Acknowledgement is accurate and does not overpromise.

### During investigation
- [ ] Access scope is checked at every read.
- [ ] Next action and customer update are scheduled.
- [ ] Handoffs preserve ownership and received/deadline timestamps.
- [ ] Finance, Legal, Trust & Safety or Security own their specialist decisions.
- [ ] Authoritative business records, not support notes, are corrected.
- [ ] Internal notes and customer messages remain separate.

### Before resolution/closure
- [ ] Verified facts, action and source record are documented.
- [ ] Customer response and evidence are preserved.
- [ ] Related specialist, provider or statutory case remains linked and open as required.
- [ ] Support access grants are expired/revoked.
- [ ] No pending high-risk task or legal hold is overlooked.
- [ ] Reopen/appeal path is communicated where applicable.

## 43. Definition of done

This specification is ready for implementation planning when:

- Each open decision has an accountable owner and recorded outcome.
- The exact legal/grievance model has been reviewed for the launch entity and service.
- The support data model and constraints match the canonical schema.
- Every API and UI action maps to a command-specific permission and resource scope.
- Case access, internal notes, attachments and support grants pass negative authorization tests.
- Payment, safety, security, privacy and statutory escalations are rehearsed with actual accountable people.
- Retention and legal-hold behavior is tested end-to-end.
- Customer templates are reviewed, accessible, localized as approved and accurate.
- Staffing and published service commitments are supported by real capacity.
- Production go-live evidence is attached to the exact release commit.

**Completion of this document does not mean the support desk, legal grievance process or any operational service is live.**
