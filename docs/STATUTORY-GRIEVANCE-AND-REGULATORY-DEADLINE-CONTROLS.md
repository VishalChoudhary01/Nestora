# Nestora — Statutory Grievance and Regulatory Deadline Controls

**Status:** Proposed compliance operations and software-control specification  
**Review baseline:** 30 November 2026  
**Jurisdiction focus:** India; entity/service/state coverage must be confirmed by qualified counsel  
**Primary source of truth:** This document governs statutory consumer-grievance classification, receipt evidence, statutory clocks, escalation, and redressal evidence. It does not replace the official legal instruments or legal advice.

> This specification does not conclude that Nestora is an e-commerce entity, marketplace e-commerce entity, seller, intermediary, or covered “consumer” service provider. Applicability depends on the actual legal entity, platform conduct, transaction, supplier, consumer and complaint. Do not enable statutory classification or public claims until qualified Indian counsel has signed the applicable decision record.

---

## 1. Purpose and non-negotiable distinction

Nestora must distinguish these workflows:

1. **Ordinary support case:** product/account/workspace assistance, without a confirmed statutory consumer-grievance trigger.
2. **Consumer complaint under an applicable e-commerce regime:** a complaint received by a covered e-commerce entity or covered seller that triggers the designated grievance-officer process.
3. **Other statutory/regulatory complaint:** for example, an intermediary notice, privacy/data-protection request, payment complaint, telecom complaint, employment complaint, property/tenancy authority complaint or law-enforcement request. Each has its own legal test, recipient, clock and evidence.
4. **Consumer Commission/National Consumer Helpline escalation:** a separate external channel or process. It is not a substitute for the entity’s own grievance officer workflow.
5. **Security incident, safety allegation or owner–tenant dispute:** a separate specialist workflow may run in parallel. It does not extinguish an applicable consumer grievance.

A generic support ticket, an automated acknowledgement, an internal support SLA, a provider complaint or case closure is not automatically a statutory acknowledgement or redressal.

## 2. Legal source and effective-date register

### 2.1 Consumer Protection (E-Commerce) Rules, 2020 — current baseline

The Gazette notification G.S.R. 462(E), dated 23 July 2020, states that the Rules apply, subject to their text and exceptions, to goods and services bought or sold over digital/electronic networks, including marketplace and inventory models. It defines an e-commerce entity and marketplace e-commerce entity. The applicability of those definitions to Nestora’s actual rental marketplace, legal entity and supplier relationships requires counsel review.

For a covered e-commerce entity, the original Rule 4 provides, among other things:

- Rule 4(4): establish an adequate grievance redressal mechanism having regard to the number of grievances ordinarily received from India; appoint a grievance officer; display the officer’s name, contact details and designation.
- Rule 4(5): ensure the grievance officer acknowledges receipt of a consumer complaint within 48 hours and redresses it within one month from the date of receipt.
- Rule 4(7): under the original text, make best efforts to become a partner in the National Consumer Helpline convergence process.
- Rule 5(3)(b): a marketplace e-commerce entity must provide a ticket number for each complaint through which the consumer can track status.
- Rule 6(4)(b): a seller offering goods/services through a marketplace must appoint its own grievance officer and ensure that officer acknowledges each consumer complaint within 48 hours and redresses it within one month from the date of receipt. This is a separate seller-side obligation; counsel must classify each landlord/service-provider population, the seller's own legal entity and receipt channel, and any applicable personal-capacity exclusion.

### 2.2 Consumer Protection (E-Commerce) (Amendment) Rules, 2026 — future-effective baseline

The Gazette notification G.S.R. 789(E), dated 9 September 2026, states that the amendment comes into force on **1 January 2027**. As at this document’s review date, 30 November 2026, that commencement date is still in the future.

From 1 January 2027, the amended Rule 4 text:

- revises Rule 4(2) platform disclosures, including legal name, principal geographic address of headquarters and branches, website details, and customer-care/grievance-officer contact details;
- revises Rule 4(5) to retain the 48-hour acknowledgement and one-month redressal requirements and additionally require the grievance officer to provide the complainant a copy of the complaint as recorded by the officer; and
- replaces the best-efforts wording in Rule 4(7) with a requirement that every e-commerce entity become a partner in the National Consumer Helpline convergence process.

The 2026 amendment also introduces further marketplace/product disclosure and dark-pattern obligations outside the primary scope of this deadline-control document. Legal must assess those obligations in the broader marketplace release review.

**Entity-versus-seller distinction:** the 2026 Gazette substitutes Rule 4(5) for the e-commerce entity's grievance officer and changes Rule 6(5), but does not expressly amend seller-side Rule 6(4)(b). The text therefore does not expressly extend Rule 4(5)'s new recorded-copy wording to the separate seller officer under Rule 6(4)(b). Do not automatically apply or exclude that copy duty for seller records; obtain a written counsel interpretation of the consolidated Rules and record the result by obligated entity and rule.

### 2.3 Effective-date rule

| Rule set | Effective period | 48-hour acknowledgement | One-month redressal | Copy of complaint as recorded | NCH partnership |
|---|---|---|---|---|---|
| Original 2020 Rules | 23 July 2020 through 31 December 2026, subject to other applicable amendments | Required for covered cases | Required for covered cases | Not added by the 2026 amendment until its commencement | Best-efforts wording |
| 2026 Amendment | From 1 January 2027 | Required | Required | Required | Mandatory wording |

Do not use a single static rule description for all time. Store the instrument/version, effective-from/effective-to, applicability decision and policy version used for each grievance. For a complaint received near a commencement boundary, Legal must decide the applicable transitional rule; Engineering must not infer it from a database date comparison.

### 2.4 Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 — separate intermediary grievance process

If qualified counsel determines that a Nestora legal entity is an intermediary for a relevant service or content surface, Rule 3(2) creates a separate grievance and urgent-content process. Do not assume every listing, application, message, file or user-generated record makes every Nestora entity an intermediary; record the legal entity, service, conduct and content scope covered by the opinion.

Under the consolidated Rules updated 10 February 2026:

- **Rule 3(2)(a)(i) — ordinary intermediary grievance:** the appointed Grievance Officer must acknowledge a covered complaint within **24 hours** and resolve it within **seven days from receipt**.
- **Rule 3(2)(a)(ii) — authority order/notice acknowledgement:** the Grievance Officer must receive and acknowledge orders, notices or directions issued by the Appropriate Government, a competent authority or a court of competent jurisdiction. This clause states no numeric acknowledgement period; do not invent one. Record the source, receipt, acknowledgement and any connected action separately.
- **Rule 3(2)(a)(i), first proviso — specified content-removal complaint:** a complaint requesting removal of information or a communication link relating to Rule 3(1)(b), except sub-clauses (i), (iv) and (xi), must be acted upon as expeditiously as possible and resolved within **36 hours of reporting**. This is a defined subset, not a universal 36-hour takedown deadline.
- **Rule 3(2)(b) — specified individual-content complaint:** on receipt of a complaint by an individual or a person on their behalf about content prima facie exposing that individual's private area, showing the individual in full or partial nudity or a sexual act/conduct, or impersonating the individual electronically (including artificially morphed images), the intermediary must take all reasonable and practicable measures to remove or disable access within **two hours of receipt**. This is an urgent containment/action requirement for the specified content, not a general two-hour resolution period for every grievance.

G.S.R. 120(E), dated 10 February 2026, came into force on **20 February 2026**. It substituted the ordinary resolution period from 15 to seven days, the specified Rule 3(2)(a)(i) removal period from 72 to 36 hours, and the Rule 3(2)(b) action period from 24 to two hours. The 24-hour acknowledgement requirement is present in the consolidated Rule 3(2)(a)(i) text. G.S.R. 148(E), dated 26 February 2026, issued a corrigendum to G.S.R. 120(E), including correction of the criminal-law citation to the Bharatiya Nyaya Sanhita, 2023 read with the Bharatiya Nagarik Suraksha Sanhita, 2023. Use the consolidated official Rules PDF and corrigendum, not the uncorrected notification alone.

| IT Rules process | Required action / clock | Scope and guardrail |
|---|---|---|
| Rule 3(2)(a)(i) | Acknowledge within 24 hours; resolve within 7 days from receipt | Only where the entity/service is an intermediary and the complaint falls within Rule 3(2)(a) |
| Rule 3(2)(a)(ii) | Receive and acknowledge the specified Government/competent-authority/court order, notice or direction | No numeric time period stated in this clause; record promptly under the approved operating procedure without inventing a statutory timer |
| Rule 3(2)(a)(i), first proviso | Act expeditiously and resolve within 36 hours of reporting | Only the specified Rule 3(1)(b) removal requests, excluding sub-clauses (i), (iv) and (xi) |
| Rule 3(2)(b) | Take all reasonable and practicable measures to remove/disable access within 2 hours of receipt | Only the enumerated individual privacy/nudity/sexual-act/impersonation complaint category; not a universal complaint-resolution clock |
| Rule 3(1)(d) | Remove/disable access as early as possible and no later than 3 hours after actual knowledge | Only the specified court order or reasoned written intimation by the properly authorised Government/agency officer; not a user complaint clock |
| Rule 3(1)(g) | Preserve removed/disabled information and associated records for 180 days, or longer where lawfully required | Applies to the rule's specified actual-knowledge, voluntary Rule 3(1)(b) and Rule 3(2) grievance removals |
| Rule 3A(3)–(4) | Applicable appeal filing within 30 days; Committee endeavours to resolve within 30 calendar days of receipt | Appeal route against Grievance Officer decision or qualifying unresolved grievance; exact appeal start for a no-communication case requires legal review |

Do not merge these with the e-commerce entity's Rule 4(4)–(5) or seller's Rule 6(4)(b) 48-hour/one-month obligations. One report may trigger more than one legal process. Where counsel says duties overlap, preserve separate legal-entity, rule, officer, source/authoritative receipt, policy, event, deadline and outcome records. Action under one regime does not automatically acknowledge, resolve or redress another regime's complaint.

The 2026 IT amendment also changed other intermediary due-diligence requirements. These include a distinct **Rule 3(1)(d) legal-order removal path**: after actual knowledge in the form of a court order or a reasoned written intimation from the appropriately authorised Government/agency officer, the intermediary must remove or disable access as early as possible and no later than **three hours** after that actual knowledge. This is not a user-grievance clock; validate the legal instrument, authorised sender, required particulars and receipt time before starting the order-response record. For a reasoned written intimation, the issuing officer must be authorised **by order in writing** and ordinarily be not below Joint Secretary/equivalent, or where an officer at that rank is not appointed, Director/equivalent. For police-administration intimations, each authorised officer must be not below Deputy Inspector General of Police and especially authorised by the Appropriate Government. The written intimation must specify the legal basis/statutory provision, nature of unlawful act and the specific URL/identifier/electronic location. Such intimations are subject to monthly review by an officer not below Secretary of the concerned Appropriate Government. Do not confuse this 3-hour clock with Rule 3(2)(b)'s individual-complaint 2-hour action or the Rule 3(2)(a)(i) 36-hour complaint-resolution period.

Under Rule 3(1)(g), where information is removed or access is disabled following actual knowledge under Rule 3(1)(d), voluntarily on a Rule 3(1)(b) violation, or on a grievance under Rule 3(2), preserve the information and associated records for **180 days** for investigation, or longer where required by a court or lawfully authorised Government agency. The preservation control must protect evidence integrity and be coordinated with legal holds and privacy minimisation; do not interpret normal account-erasure or case-closure policy as permission to purge it early.

Rule 3A also provides an appeal route to the Grievance Appellate Committee: a person aggrieved by a Grievance Officer decision, or whose grievance is not resolved within the applicable Rule 3(2)(a)(i), Rule 3(2)(b) or Rule 4A(11) period, may appeal under Rule 3A(3) within **30 days from receipt of communication from the Grievance Officer**. Where a grievance is not resolved and no communication is received, the precise filing trigger must be settled by counsel rather than inferred. Rule 3A(6) requires the appeal mechanism to be an **online dispute resolution mechanism**, with the entire process from filing to decision conducted digitally. The Committee must endeavour to resolve an appeal finally within **30 calendar days** of receipt under Rule 3A(4). The intermediary must comply with a Committee order and upload its compliance report as Rule 3A(7) requires. The Committee's 30-calendar-day target is the Committee's process, not an extension of the intermediary's original grievance deadlines.

Legal must separately assess the remaining Rule 3 duties, Rule 3(1)(b) categories and any other content-specific obligations before an affected content service is enabled.

**Official primary sources**

- Consumer Protection (E-Commerce) Rules, 2020, G.S.R. 462(E), 23 July 2020: [Official Gazette PDF](https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf)
- Consumer Protection (E-Commerce) (Amendment) Rules, 2026, G.S.R. 789(E), 9 September 2026: [Official Gazette PDF](https://egazette.gov.in/WriteReadData/2026/276125.pdf?v=20261117060048)
- Department of Consumer Affairs announcement, 10 September 2026: [Press Information Bureau release](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2308759&lang=2&reg=48)
- Consumer Protection Act, 2019 and definitions: [India Code portal](https://www.indiacode.nic.in/)
- Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Amendment Rules, 2026, G.S.R. 120(E), 10 February 2026, effective 20 February 2026: [Official Gazette PDF](https://egazette.gov.in/WriteReadData/2026/269993.pdf)
- Consolidated Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, updated 10 February 2026: [Ministry of Information and Broadcasting official consolidated PDF](https://mib.gov.in/sites/default/files/2026-05/it-rules-2021-2.pdf), Rule 3(2)(a)(i) and first proviso, Rule 3(2)(b), amendment footnotes.

Legal must verify the current consolidated text and any Gazette amendments immediately before a release or material policy change. A search snippet, blog summary or this specification is not a substitute for the Gazette.

## 3. Applicability decisions — no global assumption

### 3.1 Required classification dimensions

Legal must create a written applicability decision for each relevant combination of:

- legal entity that owns/operates/manages the digital facility;
- product surface and activity (public listing, search, application, viewing, rental contract, payment/collection, subscription, tenant portal or other);
- marketplace/inventory/agency/service-provider role;
- supplier/landlord/agent identity and whether that supplier is a seller/service provider for the relevant rule;
- consumer/user class and whether the person acts for a covered personal purpose or another capacity;
- actual transaction, contract and consideration flow;
- receipt channel and the entity/officer to whom the complaint is made;
- jurisdiction and applicable instrument/version;
- effective date of the activity and complaint; and
- any statutory exclusions, transitional provisions or regulator-specific directions.

The legal entity operating the marketplace, the landlord/service provider, any property manager/agent, Nestora’s SaaS supplier entity and a payment provider must not be treated as one interchangeable legal actor.

### 3.2 Required applicability outcomes

For each scoped combination, the legal decision must be one of:

- `applicable` — the identified obligation applies, with a named legal entity, officer, scope, instrument version and policy;
- `not_applicable` — a reasoned legal conclusion with evidence and review date; or
- `under_review` — facts or legal interpretation remain unresolved.

`under_review` is not permission to ignore a complaint. Route a potentially covered complaint immediately to the interim Legal owner, preserve receipt evidence and apply the approved protective operational escalation. Do not label an internal protective target as a statutory deadline. Do not mark a record `not_applicable` because the customer used an ordinary support form or because the team did not recognize the legal term.

### 3.3 Supplier and seller-side review

For every marketplace category, Legal must determine whether a landlord, property owner, property manager, broker, agent or other supplier is a seller/service provider for the applicable Rule and whether the individual-person exclusion or other facts change the result. Where Rule 6(4)(b) applies, that seller must appoint its own grievance officer and meet its own 48-hour acknowledgement and one-month redressal duties. Track the seller's legal entity, officer, receipt trigger, due dates and outcome separately from Nestora's e-commerce-entity duties under Rule 4(4)–(5). A platform receipt and a seller receipt may be different legal events: preserve both and do not assume that forwarding to the seller starts, resets or satisfies either clock without counsel-approved receipt rules. Do not promise a consumer that Nestora has redressed a seller’s obligation merely because the seller was contacted.

## 4. Complaint classification and intake trigger

### 4.1 What must be screened

An intake must be screened for a possible statutory consumer complaint where it alleges or requests action about, for example:

- misleading or materially inaccurate property/service information;
- an unavailable or misrepresented rental service;
- a platform or supplier unfair trade practice;
- an application, booking, cancellation, fee, refund or payment representation;
- failure to disclose the actual supplier, required seller details or relevant charges;
- a grievance about a service offered or facilitated through a covered e-commerce platform; or
- another allegation counsel has included in the approved classification matrix.

The list is an operational screening aid, not a legal definition. A complaint can trigger review even if the user calls it “support”, “feedback”, “refund request”, “report” or “dispute”.

### 4.2 Intake channels

For every channel that Legal approves, define who receives the complaint on behalf of the relevant entity and how the receipt instant is evidenced:

- authenticated in-product support form;
- designated grievance email address;
- customer-care phone/call-centre intake;
- written postal or branch receipt;
- National Consumer Helpline forwarding/convergence channel;
- regulator/authority forwarding; or
- another specifically approved channel.

Only channels actually operated and staffed may be published as available. This document does not authorize public intake, email ingestion, call recording, NCH integration or external vendor intake. Each needs its own API/provider, privacy, security, staffing and retention decision.

### 4.3 Receipt semantics

The statutory clock must anchor to the legally defined receipt event for the applicable entity/channel—not to the time a Support Agent opens, assigns, classifies, forwards or accepts the case.

Persist separately:

- `source_received_at`: timestamp asserted by the originating channel or sender, if present;
- `received_at`: authoritative timestamp when the complaint is legally received by the covered entity/designated channel under counsel-approved rules;
- `ingested_at`: timestamp when Nestora’s system durably records the intake;
- `recorded_by_officer_at`: time the grievance officer records or adopts the complaint, if distinct;
- `source_timezone` and source reference/evidence; and
- `receipt_basis_key` plus the policy/legal decision defining the receipt trigger;
- `obligation_subject_kind` (for example, `e_commerce_entity`, `marketplace_seller` or `intermediary`), `obligation_rule_key` (for example, Consumer Rules Rule 4(4)–(5), Rule 6(4)(b), or IT Rules Rule 3(2)(a)/(b)) and the legal entity whose duty is being tracked;
- `complaint_content_classification_key` and any Rule 3(1)(b) exclusion code needed to decide whether the 36-hour subset applies.

If the channel is temporarily unavailable or intake is captured outside the system, an approved manual continuity procedure must preserve the original receipt evidence and back-enter it without replacing the original timestamp. A delayed data entry must never reset the clock.

For forwarded National Consumer Helpline or regulator complaints, Legal must determine whether receipt by the external channel, receipt by the entity, or another event controls. Store both timestamps until that rule is approved; do not guess.

## 5. Statutory deadline policy

### 5.1 Conditional statutory clocks

For an applicable E-Commerce Rules grievance, the documented statutory periods are:

- e-commerce entity: Rule 4(4)–(5) requires its appointed grievance officer to acknowledge within 48 hours and redress within one month from the date of receipt;
- marketplace seller: Rule 6(4)(b) separately requires the seller to appoint its own grievance officer, acknowledge within 48 hours and redress within one month from the date of receipt.

These are separate obligations and may require separate statutory records, legal entities, officers, receipt timestamps and deadline calculations. Do not collapse them into one Nestora-wide clock or copy one party's receipt time to the other.

For an applicable intermediary complaint, Rule 3(2)(a)(i) requires acknowledgement within 24 hours and resolution within seven days; the first proviso may impose a 36-hour resolution period for the specified Rule 3(1)(b) removal subset. Rule 3(2)(b) separately requires reasonable and practicable removal/disablement measures within two hours for the specifically enumerated individual-content complaint. Record eligibility, exclusions and action evidence independently; do not substitute the 36-hour or two-hour action clock for the ordinary 24-hour acknowledgement/seven-day resolution track.

The exact calculation convention, time boundary, applicable entity timezone, commencement treatment and any interpretation of “date of receipt” must be approved by counsel and stored in a versioned rule policy. Do not convert one calendar month into 30 days or a fixed number of seconds.

### 5.2 Policy representation

The configuration must support, at minimum:

| Policy field | Example for covered E-Commerce Rules case | Approval requirement |
|---|---|---|
| `instrument_key` | `consumer_protection_ecommerce_rules` | Legal |
| `instrument_version` | Original 2020 text or 2026 amended text | Legal |
| `obligation_subject_kind` | `e_commerce_entity` or `marketplace_seller`, as counsel classifies | Legal |
| `obligation_rule_key` | Consumer Rules Rule 4(4)–(5), Rule 6(4)(b), IT Rules Rule 3(2)(a)/(b), or another specifically applicable provision | Legal |
| `obligated_legal_entity_reference` | Legal entity whose own duty is being tracked | Legal |
| `effective_from` | 23 July 2020 or 1 January 2027 as applicable | Verify Gazette |
| `effective_to` | Day before superseding policy, if any | Legal |
| `acknowledgement_period_kind` | `elapsed_hours` | Legal |
| `acknowledgement_period_value` | 48 | Legal |
| `redressal_period_kind` | `calendar_months_from_receipt_date` | Legal |
| `redressal_period_value` | 1 | Legal |
| `calendar_timezone` | Counsel-approved zone for the entity/receipt channel | Legal |
| `deadline_boundary_rule` | Versioned rule for exact due instant and inclusive/exclusive boundary | Legal |
| `receipt_trigger_key` | Counsel-approved channel-specific event | Legal |
| `required_ack_evidence` | Officer acknowledgement under the applicable duty; recorded-complaint copy only where the counsel-approved rule/policy requires it | Legal |
| `recorded_copy_due_rule` | Counsel-approved timing/trigger for amended Consumer Rules Rule 4(5) copy; do not assume it applies to seller or intermediary records | Legal |
| `intermediary_ack_period_hours` | 24, where Rule 3(2)(a)(i) applies | Legal |
| `intermediary_resolution_period_days` | 7, where Rule 3(2)(a)(i) applies | Legal |
| `specified_removal_resolution_hours` | 36 only for Rule 3(2)(a)(i)'s defined Rule 3(1)(b) subset and exclusions | Legal |
| `specified_individual_content_action_hours` | 2 only for Rule 3(2)(b)'s enumerated content and complainant category; action is remove/disable access, not general case resolution | Legal |
| `required_redressal_evidence` | Decision, action and complainant communication required by policy | Legal |
| `policy_version` | Immutable identifier | Legal + Engineering |

An example config is not a legal conclusion. The values above must be activated only for an applicable, approved entity/service/channel and a policy effective on the complaint’s receipt date.

### 5.3 No pause, reset or substitution

After a statutory clock starts:

- assignment, handoff, escalation or change of grievance officer does not reset it;
- one legal regime's acknowledgement, action or resolution does not satisfy a different regime's clock;
- an urgent Rule 3(2)(b) remove/disable action is tracked separately from the intermediary's acknowledgement and resolution duties;
- queue backlog, staff absence, vendor delay or system outage does not pause it;
- awaiting seller/landlord response does not automatically pause it;
- awaiting customer information does not automatically pause it;
- payment-provider investigation, refund processing or bank settlement does not automatically pause it;
- customer case reopen, ticket merge or ordinary support closure does not erase or restart it; and
- an internal support SLA cannot extend, replace or satisfy the statutory period.

Only a specific legal rule or counsel-approved interpretation may change a statutory deadline. Record the legal basis as a new event and preserve the prior calculation.

### 5.4 Internal protective alerts are not statutory deadlines

Support Operations may configure earlier internal warnings and escalation targets to create time for investigation and approval. Those are operational controls, not legal periods. Store them in `support_sla_instances` with a separate policy kind and label. Never display or report an internal target as the statutory due date.

## 6. Grievance officer and governance

Before enabling a covered workflow, each obligated legal entity must appoint the grievance officer required for its own duty and define:

- officer’s legal entity and role/designation, distinguishing the e-commerce entity's Rule 4 officer from each covered marketplace seller's Rule 6(4)(b) officer;
- published name and contact details required by the instrument effective at the time;
- authorized deputy/continuity officer and succession protocol;
- platform account, grant and exact permissions;
- independence/approval boundaries for refund, settlement, legal admission and supplier action;
- office hours and after-hours receipt coverage;
- escalation to Legal, Product, Finance, Security, Trust & Safety and management;
- workload/capacity plan based on expected grievance volume;
- leave, departure, suspension and grant-expiry coverage; and
- periodic review and attestation of published details.

A generic Support Agent, Super Admin or platform administrator is not automatically the legally appointed grievance officer. The person must be formally appointed by the obligated legal entity and given the precise authority required. A seller's appointed grievance officer is not automatically a Nestora employee or Nestora platform officer. No role should be able to edit its own legal appointment or silently change complaint deadlines.

## 7. Acknowledgement and recorded complaint copy

### 7.1 Acknowledgement

For an applicable case, the acknowledgement command must:

1. verify the acting officer/delegate and current legal appointment;
2. load the original complaint and the applicable statutory policy version;
3. prepare an acknowledgement without changing the complaint’s meaning;
4. include the complaint reference/ticket number where required;
5. record the message body/template version, dispatch channel and timestamp;
6. persist provider/send and delivery evidence where available; and
7. append an immutable statutory-clock event.

A generic “we received your support request” notification is not sufficient evidence unless the legal officer’s approved acknowledgement requirements are met. For a covered intermediary complaint, record the Rule 3(2)(a)(i) 24-hour acknowledgement separately and attribute it to the legally appointed intermediary Grievance Officer.

### 7.2 Copy of complaint as recorded by officer — effective from 1 January 2027

For cases governed by the amended Rule 4(5), the e-commerce entity's grievance officer must provide the complainant a copy of the complaint as recorded by that officer. This is the Rule 4(5) entity-side requirement. Do not automatically extend it to a seller's separate Rule 6(4)(b) officer: the 2026 amendment does not expressly amend that seller-side sub-rule, so the treatment of seller records must follow a written counsel decision.

The system must:
- preserve the source complaint as received;
- preserve the officer-recorded complaint snapshot as a separate immutable version;
- record who adopted/edited the recorded version, when and under which authority;
- show any normalization or transcription differences without silently rewriting the source;
- generate a safe copy for the complainant;
- record content hash, template/version, recipient/channel and send timestamp;
- retain delivery/dispatch evidence and failed-delivery retries; and
- provide a correction channel if the complainant disputes the recorded copy.

Before 1 January 2027, the 2026 amendment’s new copy requirement is not yet effective. Nestora may adopt a copy as a voluntary control only after Legal approves its form and privacy implications; do not describe it as already mandated by the future rule.

## 8. Investigation and supplier response

A grievance officer may delegate factual investigation, but retains the entity’s accountability under the approved model.

- Assign an investigator and due internal next action without changing the statutory receipt time.
- Request supplier/landlord evidence under the applicable contract and privacy policy.
- Preserve seller responses, property/listing version, application/tenancy references, communication and payment/provider facts.
- Separate verified facts, customer allegations, supplier assertions and internal conclusions.
- Do not disclose the complainant’s unnecessary personal data to the supplier.
- Do not let a seller response automatically close the grievance.
- Escalate safety, discrimination, fraud, identity compromise, data breach and financial loss to the specialist owner in parallel.
- Do not make a refund, compensation, waiver, admission or tenancy/legal determination outside the responsible authority’s delegated power.

## 9. Redressal, response and disposition

### 9.1 Distinct events

Keep these outcomes distinct:

- `response_prepared`: draft exists;
- `response_approved`: required legal/finance/product approval completed;
- `response_sent`: a final response was dispatched;
- `redressal_action_completed`: the promised action (for example, correction, cancellation, refund instruction, supplier remedy or other approved relief) has authoritative evidence;
- `redressed`: the appointed/authorized officer records that the grievance has been redressed under the approved legal interpretation; and
- `not_redressed_or_disputed`: the complainant remains dissatisfied or the issue is unresolved, requiring escalation/appeal/referral as applicable.

The legal meaning of “redress” and acceptable closure evidence must be approved for the applicable instrument and issue type. Sending a reply, closing a support ticket, issuing a refund request or forwarding an issue to a landlord/provider is not automatically redressal.

### 9.2 Required redressal evidence

The record must link:
- decision/outcome and reason;
- facts/evidence considered;
- responsible decision-maker and approvals;
- corrective action and authoritative reference;
- customer communication and dispatch evidence;
- refund/payment references, if applicable, without changing payment source-of-truth;
- supplier/landlord action and evidence, if relevant;
- completion time and legal-policy version; and
- any outstanding appeal, review or external forum path.

Do not set `redressed_at` before the required action/evidence and officer decision are complete.

### 9.3 No forced closure

A statutory grievance record may remain open after the generic ticket is closed, and vice versa. Never close a statutory record solely because:
- the support ticket is resolved/closed;
- the supplier has been contacted;
- an acknowledgement was sent;
- the customer has not replied;
- a refund has been requested but not completed; or
- the case was merged into another ticket.

## 10. National Consumer Helpline convergence

The original Rule 4(7) uses best-efforts wording. The 2026 amendment replaces it with mandatory partnership wording from 1 January 2027 for every e-commerce entity covered by the Rules.

Before the effective date and where applicable, Legal/Operations must:
- determine the required NCH partner/convergence process;
- identify the covered entity and responsible officer;
- confirm available technical/operational onboarding and accepted formats;
- map NCH complaint IDs to Nestora grievance references;
- record source receipt timestamps and transmission timestamps separately;
- reconcile status updates and outcome submissions;
- prevent duplicate cases while preserving each external reference; and
- define outage/manual fallback and evidence retention.

The NCH process is not a replacement for Nestora’s own grievance officer, statutory acknowledgement or redressal obligations. NCH integration is disabled until the provider/process agreement, access, security, privacy, staffing and legal requirements are approved.

## 11. Ticket number and public disclosures

Where a covered marketplace e-commerce entity must provide a ticket number for each complaint under Rule 5(3)(b), use a stable, non-guessable public complaint reference. It is a tracking identifier, not an access credential.

The public disclosure checklist must be versioned by effective date and entity. Include the information required by the then-effective Rules, including:
- legal entity name;
- principal geographic address of headquarters and branches;
- website name/details;
- customer-care and grievance-officer contact details;
- grievance officer name/designation/contact details as required;
- seller/service provider details where required; and
- accessible complaint tracking/receipt mechanism.

The 2026 amendment’s revised Rule 4(2) contact wording is effective from 1 January 2027. Legal must approve the exact content and placement before publication.

## 12. Database and event model

The canonical table details are in `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`, `DATABASE-SCHEMA.md` and `DATABASE-CONSTRAINTS.md`. The statutory register must include, at minimum:

- obligated legal entity and party kind (`e_commerce_entity` or `marketplace_seller`), source rule, service/activity scope, jurisdiction and supplier role where relevant;
- applicable instrument, version, effective period and counsel decision reference;
- applicability status (`under_review`, `applicable`, `not_applicable`) and reason;
- appointed officer/delegate reference and appointment version;
- source channel, external reference and source-received timestamp;
- authoritative received timestamp, receipt basis and evidence;
- original complaint snapshot reference/hash;
- officer-recorded complaint snapshot reference/hash/version;
- acknowledgement due/sent and copy-sent evidence, as required by the effective instrument;
- redressal due, response sent, action completed and redressed evidence;
- statutory clock policy and calculation version;
- immutable clock events, prior calculations and corrections; and
- retention/legal-hold references.

The same case may have distinct statutory records for distinct entities/instruments only when legally required. Use a Legal-approved uniqueness key. The record must not use one global boolean to represent multiple legal regimes.

## 13. Clock calculation and event ledger

Every calculation event must preserve:
- clock kind and legal instrument;
- policy version and applicability decision;
- input receipt timestamp and receipt-basis key;
- timezone/calendar/boundary rule;
- calculated due instant and human-readable date;
- calculation code version;
- calculation actor/worker and timestamp; and
- prior calculation reference when correcting or superseding a value.

Required event keys include:
- `complaint_received`;
- `intermediary_complaint_acknowledged`;
- `intermediary_complaint_resolved`;
- `intermediary_authority_order_notice_received`;
- `intermediary_authority_order_notice_acknowledged`;
- `specified_rule_3_1_b_removal_report_received`;
- `specified_rule_3_1_b_removal_resolved`;
- `specified_rule_3_2_b_individual_content_report_received`;
- `specified_rule_3_2_b_remove_disable_action_completed`;
- `authorised_intermediary_order_received`;
- `rule_3_1_d_remove_disable_action_completed`;
- `rule_3_1_g_preservation_hold_started`;
- `grievance_appellate_committee_appeal_received`;
- `grievance_appellate_committee_order_received`;
- `grievance_appellate_committee_order_complied`;
- `applicability_review_started`;
- `applicability_decided_applicable`;
- `applicability_decided_not_applicable`;
- `recorded_complaint_snapshot_created`;
- `statutory_deadlines_calculated`;
- `acknowledgement_sent`;
- `recorded_complaint_copy_sent`;
- `investigation_assigned`;
- `supplier_response_received`;
- `redressal_decision_recorded`;
- `corrective_action_completed`;
- `final_response_sent`;
- `redressed`;
- `not_redressed_or_disputed`;
- `deadline_calculation_corrected`; and
- `external_escalation_recorded`.

Events are append-only. A correction creates a new calculation event with the legal reason and evidence; it does not overwrite an old timestamp or due date.

## 14. Escalation and breach controls

For every applicable grievance, configure internal monitoring for:
- unassigned or unaccepted case;
- applicability still under review;
- no acknowledgement evidence;
- deadline approaching under the approved policy;
- acknowledgement not sent by statutory due;
- redressal action blocked by supplier/provider;
- redressal deadline approaching;
- missed deadline;
- outbound message dispatch/delivery failure;
- designated officer/grant unavailable or expiring;
- NCH/provider transmission failure; and
- statutory record missing from daily compliance report.

Internal warning buffers must be configured and approved by Support/Legal/Operations. This document does not invent a 24-hour, 7-day or other new statutory/internal threshold.

A breach alert must create an accountable task/incident, preserve original due date, identify the officer and escalation chain, record mitigation and require a post-breach review. No automated status change may conceal a missed deadline.

## 15. Role and permission boundaries

- **E-commerce entity Grievance Officer:** legally appointed decision owner for that entity's Rule 4 duty; only this role or a validly appointed delegate may perform its officer-only commands.
- **Marketplace seller Grievance Officer:** separately appointed by a seller where Rule 6(4)(b) applies; may perform only that seller's grievance duties and must not be represented as Nestora's officer unless separately appointed by Nestora.
- **Intermediary Grievance Officer:** appointed for the legal entity/service counsel classifies as an intermediary; owns Rule 3(2)(a) complaints and ensures the urgent Rule 3(2)(b) process is executed. This role and its permissions are separate from Consumer E-Commerce Rules officer duties, even if one person is formally appointed to more than one role.
- **Support Agent:** collects facts, creates ordinary support cases, routes a potential complaint and communicates approved updates; cannot self-classify a statutory case as not applicable or record redressal unless separately appointed and authorized.
- **Legal/Compliance Reviewer:** approves applicability, instrument version, deadline calculation policy, exception and legal response wording.
- **Product/Operations:** maintains intake channel availability, staff coverage, customer-care disclosure and support queue.
- **Finance:** approves financial remedy/refund only within delegated finance policy; it does not independently close statutory grievance.
- **Security/Privacy:** reviews sensitive evidence, privacy incidents and restricted data access.
- **Super Admin:** platform authority does not automatically make the holder the legally appointed grievance officer.

Permissions must be command-specific and segregated. Appointment, deputy assignment, permission grant, policy publication and officer removal require audit evidence and appropriate independent approval.

## 16. Privacy, evidence and retention

- Preserve the original complaint and officer-recorded copy separately.
- Collect only data necessary to assess and redress the complaint.
- Keep internal legal advice, internal notes, other users’ personal data and sensitive supplier evidence out of the customer-visible complaint copy unless approved.
- Restrict complaint/evidence reads to current case scope and purpose.
- Log sensitive reads, exports, copies and disclosures without copying the full complaint into generic audit JSON.
- Use private storage, content scanning and short-lived signed URLs for attachments.
- Apply approved category-specific retention and legal holds; do not invent a statutory retention duration.
- A legal hold must identify scope, authority, reason, owner, review date and release.
- Account deletion or support-ticket closure must not cascade-delete a live statutory record or required complaint evidence.
- Deletion workers must re-check holds and statutory/financial retention before purging bytes.

## 17. API and service commands

The following are logical application commands. Exact routes and permission keys must be registered in `API-ROUTES.md`, `ROLE-PERMISSIONS-MATRIX.md` and `API-CONTRACTS.md` before implementation.

- `recordPotentialConsumerComplaint`
- `classifyStatutoryApplicability`
- `recordOfficerAppointment`
- `recordComplaintReceipt`
- `createOfficerRecordedComplaintCopy`
- `calculateStatutoryDeadlines`
- `sendStatutoryAcknowledgement`
- `sendRecordedComplaintCopy`
- `recordSupplierEvidence`
- `recordRedressalDecision`
- `recordCorrectiveAction`
- `recordFinalResponse`
- `markGrievanceRedressed`
- `correctStatutoryDeadline`
- `recordExternalEscalation`
- `recordDeadlineBreach`
- `recordIntermediaryOrderResponse` — validates the court/authority, written delegation, issuing-officer rank, statutory particulars and exact content locator.
- `acknowledgeIntermediaryAuthorityNotice` — records receipt and acknowledgement of a Rule 3(2)(a)(ii) order/notice/direction without inventing a numeric deadline.
- `completeIntermediaryOrderRemoval`
- `recordIntermediaryPreservation`
- `registerGrievanceAppellateCommitteeAppeal`
- `recordGrievanceAppellateCommitteeOrderCompliance`
- `revokeOfficerAppointment`

Every command rechecks the current legal entity, effective policy, actor appointment, permission, case scope, version, deadline evidence and idempotency. A browser callback or ordinary support status update cannot mark a grievance acknowledged or redressed.

## 18. Notification and delivery semantics

- A queued notification is not an acknowledgement.
- A provider accepting a message is not necessarily proof of delivery.
- Record channel, template/policy version, recipient, dispatch attempt, provider reference, result and timestamp.
- Preserve failed attempts and retries; do not create a new complaint or reset the clock when retrying.
- When the customer’s channel fails, use an approved alternate channel and preserve proof.
- Do not send full complaint details to push notifications or lock-screen previews.
- Notify only the authorized complainant/representative; participant/proxy access remains approval-gated.
- Do not expose internal legal classification or officer notes in customer notifications.

## 19. Operational reports

Restricted compliance dashboard/report should include:
- complaints received by legal entity, activity, jurisdiction, channel and instrument version;
- applicability decisions pending, applicable and not applicable with reason;
- acknowledgement due/complete/breached;
- recorded-copy delivery due/complete for the amended rule period;
- redressal due/complete/breached;
- open age against statutory and internal clocks separately;
- officer/queue workload, unassigned cases and coverage;
- supplier/provider dependencies and blocked remedies;
- NCH references/partner transmission status where applicable;
- external escalations and post-breach actions; and
- evidence completeness, corrections and legal holds.

Every report states effective date, policy version, time zone, as-of time, data completeness and whether it is statutory or internal. Never combine internal support SLA performance and statutory compliance into one percentage.

## 20. Test requirements

### Applicability and effective dates
- same business facts plus different legal entity produce the correct scoped decision;
- a covered marketplace seller receives a separate Rule 6(4)(b) obligation record, officer, receipt basis and 48-hour/one-month clocks from the e-commerce entity's Rule 4 obligation;
- where the entity/service is an intermediary, Rule 3(2)(a)(i) 24-hour acknowledgement and seven-day resolution are separate from Consumer E-Commerce clocks;
- only the specified Rule 3(1)(b) subset enters the 36-hour resolution path, with sub-clauses (i), (iv) and (xi) exclusions tested;
- only Rule 3(2)(b)'s enumerated individual-content complaints enter the two-hour remove/disable-access action path;
- seller and platform receipt events, deadline calculations, acknowledgements and redressal outcomes cannot overwrite or satisfy one another merely because a complaint is forwarded;
- `under_review` is not silently treated as `not_applicable`;
- complaint received 31 December 2026 uses the counsel-approved transitional policy;
- complaint received 1 January 2027 uses the Consumer E-Commerce policy effective on that date where applicable;
- an intermediary complaint follows Rule 3(2)(a)(i)'s 24-hour acknowledgement/seven-day resolution rules effective under the consolidated Rules from 20 February 2026;
- the Rule 3(1)(b) 36-hour subset is limited to its exact text and exclusions;
- a Rule 3(2)(b) report triggers the two-hour removal/disablement control only when all statutory category and complainant conditions are met;
- a complaint received before 1 January 2027 but still open, acknowledged or redressed after commencement follows a documented counsel-approved transition decision; do not infer the recorded-copy obligation solely from the action date or receipt date;
- the amended Rule 4(5) recorded-copy timing is separately configured from acknowledgement when counsel determines a distinct trigger/deadline;
- seller Rule 6(4)(b) records do not inherit the amended Rule 4(5) copy requirement without an express counsel decision;
- a corrected policy does not overwrite prior complaint calculations;
- seller-side and platform-side duties are tested independently.

### Receipt and deadlines
- system ingestion delay does not replace authoritative receipt time;
- source timestamp and entity receipt timestamp remain separately preserved;
- 48-hour calculation is tested at exact boundary and just before/after;
- intermediary 24-hour acknowledgement and seven-day resolution are tested independently;
- Rule 3(2)(a)(ii) authority orders/notices/directions are received and acknowledged with source, recipient and actor evidence; no statutory numeric due time is fabricated;
- the specified 36-hour Rule 3(1)(b) removal subset is tested for inclusion and every statutory exclusion;
- the two-hour Rule 3(2)(b) path is tested for each enumerated category, receipt basis and complainant/on-behalf condition, and does not mark the entire grievance resolved;
- a qualifying court order or authorised Government/agency intimation starts a separate three-hour Rule 3(1)(d) removal path only after written delegation, officer rank, police-DIG rule where applicable, statutory particulars and exact content location are verified;
- a Rule 3(1)(g) preservation duty creates a 180-day evidence hold for the specified removal circumstances, with longer lawful holds supported;
- Rule 3A appeal eligibility, the 30-day filing period from Grievance Officer communication and Committee outcome/compliance are tracked without resetting the underlying grievance clock; the no-communication case follows counsel-approved policy;
- Rule 3A(6) appeal intake, evidence, hearing/process and decision are conducted digitally through the configured online dispute resolution mechanism;
- one-calendar-month calculation is tested across short/long months, month-end, leap year, timezone conversion and approved boundary rule;
- a complaint received via an external NCH/authority channel follows the approved receipt rule;
- daylight/timezone/library updates do not silently rewrite stored due instants.

### Acknowledgement and redressal
- queued, failed or provider-accepted-but-undelivered notification is not falsely recorded as sent/delivered;
- current 2020 policy does not claim the future amended copy requirement as already in force;
- intermediary action under Rule 3(2)(b) is recorded as remove/disable access within two hours when the category applies, with source evidence and no false claim that the complaint was fully resolved;
- a Rule 3(2)(a)(i) 36-hour resolution clock is not applied to excluded Rule 3(1)(b) sub-clauses (i), (iv) or (xi);
- Rule 3(1)(d) order response is separately evidenced and met within three hours of the validated actual-knowledge event; written intimations must pass written-delegation/rank, police-DIG and required-content checks;
- Rule 3(1)(g) preservation is applied for 180 days to the specified removed information/associated records or longer where lawfully required;
- Rule 3A appeals are filed/processed through the fully digital mechanism; communication-based 30-day filing and any unresolved/no-communication trigger are correctly handled;
- Rule 3A appeal and Committee-order compliance facts are recorded without overwriting the original grievance outcome; the appeal's filing-to-decision path is digital;
- Rule 3(2)(a)(ii) receipt/acknowledgement is logged separately from any three-hour Rule 3(1)(d) takedown action;
- from 1 January 2027, applicable amended Rule 4(5) workflow requires a recorded complaint copy and stores hash/dispatch evidence;
- support response, supplier contact, ticket closure or refund initiation alone cannot mark redressed;
- statutory clock does not pause when customer/supplier/provider is awaited;
- closing a support ticket does not close an open statutory record.

### Authorization and integrity
- Support Agent without appointment cannot mark applicability, send officer-only statutory notice or mark redressed;
- expired/revoked officer appointment blocks the next command;
- no customer or supplier may alter receipt time, legal entity, instrument version or due date;
- duplicate commands are idempotent and do not duplicate acknowledgements/redressal events;
- external reference deduplication preserves distinct legal records where required;
- legal correction appends a new calculation and preserves prior due date;
- legal hold blocks evidence deletion and is replayed after restore.

## 21. Decisions required before enablement

| ID | Decision | Owner | Blocks |
|---|---|---|---|
| SG-DEC-001 | Is each Nestora legal entity/service an e-commerce entity or marketplace e-commerce entity for rental services? | Qualified Indian counsel / Board | Applicability |
| SG-DEC-002 | Which user/consumer and transaction categories fall within the Rules? | Legal / Product | Complaint classifier |
| SG-DEC-003 | Which landlord/owner/agent categories are sellers/service providers with separate Rule 6(4)(b) grievance officer, 48-hour acknowledgement and one-month redressal duties? | Legal / Marketplace | Seller grievance handoff, separate officer and seller-side clocks |
| SG-DEC-004 | Which complaint channels constitute receipt by each covered entity? | Legal / Operations | Clock start |
| SG-DEC-005 | Who is the appointed grievance officer, deputy and continuity owner? | Board / Legal / HR | Public disclosure and officer commands |
| SG-DEC-006 | Exact 48-hour and one-month calculation timezone/boundary and transitional treatment | Qualified Indian counsel | Deadline engine |
| SG-DEC-007 | Meaning/evidence standard for redressal by issue category | Legal / Product / Finance | Redressal state |
| SG-DEC-008 | Public legal entity/contact/officer disclosures and effective-date rollout | Legal / Product | Public release |
| SG-DEC-009 | NCH partnership/convergence onboarding from 1 January 2027, if covered | Legal / Operations | 2027 readiness |
| SG-DEC-010 | Whether/when seller, provider or NCH-originated complaints are ingested into Nestora | Legal / Support / Security | External intake |
| SG-DEC-011 | Approved internal warning buffers and staffing rota | Support / Legal / Operations | Deadline monitoring |
| SG-DEC-012 | Retention schedule and complaint/evidence legal-hold scope | Legal / Privacy | Data lifecycle |
| SG-DEC-013 | Whether voluntary recorded-complaint copy is sent before 1 January 2027 | Legal / Privacy | Acknowledgement UX |
| SG-DEC-016 | Under amended Rule 4(5), when must the officer-recorded complaint copy be provided, and is it required with the 48-hour acknowledgement or on another counsel-interpreted schedule? | Qualified Indian counsel | Copy due-date policy and worker |
| SG-DEC-017 | How do the amended Rule 4(5) copy requirement and other amended obligations apply to complaints received before 1 January 2027 but still open or acted on after commencement? | Qualified Indian counsel | Transition policy and cutover tests |
| SG-DEC-018 | Does any seller-side recorded-copy duty arise under Rule 6(4)(b) or another provision after the 2026 amendment, notwithstanding that Rule 6(4)(b) is not expressly amended? | Qualified Indian counsel | Seller-side policy and disclosures |
| SG-DEC-019 | Is each Nestora entity/service an intermediary for listings, reviews, messages, documents or other user content, and which complaint categories fall under Rule 3(2)(a)? | Qualified Indian counsel / Product | Intermediary grievance applicability and officer model |
| SG-DEC-020 | Which exact Rule 3(1)(b) removal complaints and exclusions trigger the 36-hour proviso, and what evidence proves classification and resolution? | Qualified Indian counsel / Trust & Safety | 36-hour eligibility classifier and content-removal workflow |
| SG-DEC-021 | Which Rule 3(2)(b) individual-content categories and on-behalf reports require two-hour removal/disablement, and who provides 24/7 receipt and action coverage? | Qualified Indian counsel / Trust & Safety / Security | Two-hour urgent intake, escalation and action workflow |
| SG-DEC-022 | Which court orders or reasoned Government/agency intimations meet Rule 3(1)(d), who validates written delegation, Joint Secretary/Director or police-DIG rank, statutory particulars and actual knowledge, and how is the three-hour removal deadline covered? | Legal / Trust & Safety / Security | Authorised-order intake and three-hour action workflow |
| SG-DEC-023 | How will Rule 3(1)(g)'s 180-day preservation and any longer court/Government hold be enforced, audited and replayed after restore? | Legal / Privacy / Security / Engineering | Evidence preservation, retention and restore control |
| SG-DEC-024 | What is the Rule 3A appeal filing trigger in an unresolved case without a Grievance Officer communication, and who owns GAC filings/orders/compliance reports? | Qualified Indian counsel / Legal / Operations | Appeal intake, deadline policy and GAC compliance |
| SG-DEC-025 | Which staffed channel and responsible Grievance Officer receives and acknowledges Rule 3(2)(a)(ii) Government/authority/court orders, notices and directions, and what evidence records receipt/acknowledgement without inventing a numeric statutory deadline? | Legal / Security / Operations | Authority-notice receipt, acknowledgement and escalation workflow |
| SG-DEC-026 | Which digital online dispute resolution workflow will implement Rule 3A(6), including filing capture, communication-based 30-day window, documents, digital decision and Rule 3A(7) compliance report? | Legal / Product / Support / Engineering | GAC digital appeal capability and evidence retention |
| SG-DEC-014 | Final route, permission and maker-checker matrix for statutory commands | Security / Legal / Backend | API activation |
| SG-DEC-015 | Exact 2026 Amendment changes beyond grievance redressal that affect marketplace launch | Legal / Product | E-commerce launch |

No decision is approved by creating this document. Store the signed opinion, instrument copy/version, factual assumptions, approver, approval date, review date and release/capability scope in the legal decision register.

## 22. Implementation and rollout sequence

1. Obtain the legal entity/activity/supplier/consumer applicability opinion.
2. Approve the officer appointment and deputy/continuity model.
3. Approve channel-specific receipt semantics and effective-date policy.
4. Approve complaint classification matrix, statutory redress meaning and internal warning policy.
5. Confirm current and 1 January 2027 future-effective requirements; plan the commencement cutover.
6. Extend support statutory record/event schema and PostgreSQL constraints.
7. Register routes, command DTOs, exact permissions and notification templates, including Rule 3(2)(a)(ii) order/notice receipt and acknowledgement and the digital Rule 3A appeal workflow.
8. Implement idempotent receipt, classification, acknowledgement, recorded-copy, authority-notice acknowledgement, redressal, correction, GAC appeal and order-compliance commands.
9. Implement monitored worker/alerts/report with durable evidence and legal-hold checks.
10. Complete operator training, public disclosure, seller handoff and NCH process where applicable.
11. Run boundary, failure, duplicate, authorization and migration tests.
12. Obtain Legal, Support Operations, Privacy/Security and Engineering sign-off before enabling the covered workflow.

## 23. Release gates

Do not enable a statutory grievance workflow for a legal entity/service until:

- a dated signed counsel decision confirms applicability and identifies the instrument/version;
- designated grievance officer and deputy are appointed and access-tested;
- receipt channels are staffed and timestamp evidence is proven;
- 48-hour and one-month calculations pass the approved boundary tests;
- effective-date cutover for 1 January 2027 has been rehearsed;
- recorded complaint copy and evidence are implemented for the amended period, where applicable;
- public entity/officer/contact disclosures are approved and published;
- seller responsibilities, including separate Rule 6(4)(b) officer/deadline controls, intermediary status/Rule 3(2)(a)/(b) applicability, Rule 3(1)(d) order handling, Rule 3(1)(g) preservation, Rule 3A appeals and NCH obligations are resolved where applicable;
- recorded-copy trigger/timing and pre-commencement open-case transition rules are approved and implemented for the exact obligations to which they apply;
- redressal authority and finance remedy boundaries are configured;
- deadline monitoring, escalation, continuity and breach runbooks are staffed;
- retention, privacy, legal hold, export and restore controls pass;
- production reports reconcile to underlying event records; and
- a release evidence packet is signed by Legal, Support Operations, Privacy/Security and Engineering.

If applicability is unresolved, keep the covered product/channel capability gated. Where a complaint may already have been received, preserve it and escalate to counsel immediately; a product feature flag is not a reason to ignore a real-world complaint.

## 24. Cross-document ownership

- `LEGAL-AND-COMPLIANCE-CHECKLIST.md` owns statutory source register, applicability questions and counsel decisions.
- `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md` owns support handling, triage, handoff and staffed procedure.
- `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` owns case/grievance persistence and integrity.
- `DATABASE-SCHEMA.md` and `DATABASE-CONSTRAINTS.md` own field/FK/index/database enforcement.
- `STATE-MACHINES.md` owns support aggregate lifecycle; this document owns statutory clock event semantics.
- `API-ROUTES.md`, `API-CONTRACTS.md` and `ROLE-PERMISSIONS-MATRIX.md` own route, DTO and access implementation.
- `NOTIFICATIONS.md` owns delivery adapters and preferences.
- `DATA-LIFECYCLE.md`, `FILE-STORAGE.md` and `AUDIT-LOGGING.md` own retention, evidence and sensitive access records.
- `PRODUCTION-READINESS-CHECKLIST.md` owns release sign-off and production evidence.
- `IMPLEMENTATION-ROADMAP.md` owns milestone sequencing.

When sources conflict, legal interpretation must be updated in the legal register; engineering policy and technical records must then be reconciled. Do not let a general support document or a UI label override the legal decision.

## 25. AI coding agent and developer instructions

- Never infer legal applicability from the fact that Nestora has a marketplace, support ticket or payment feature.
- Never invent the grievance officer, legal entity, statutory clock, retention period or NCH integration.
- Preserve current-vs-future effective dates; 1 January 2027 is a commencement boundary in the reviewed 2026 amendment.
- Keep internal SLA targets separate from statutory periods.
- Use immutable receipt, complaint snapshot and clock-event evidence.
- Do not mark acknowledgement or redressal from UI state or provider queue acceptance alone.
- Do not let ticket closure, reassignment, customer waiting, supplier delay or a payment-provider dispute pause a statutory clock.
- No statutory workflow is complete without legal decision, officer appointment, event evidence, monitoring, release approval and tests.
- This is a target specification only; do not claim legal compliance, a staffed grievance office, NCH partnership, production deadline monitor or deployed schema from this document.
