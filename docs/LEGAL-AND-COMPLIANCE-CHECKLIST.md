# Nestora — Legal and Compliance Checklist

**Status:** Legal issue-spotting, applicability and evidence register; not a legal opinion or compliance certification  
**Prepared against:** Public legal-source snapshot dated 30 November 2026  
**Product:** India-first rental property management SaaS and rental-discovery marketplace  
**Initial context:** Property owners/landlords, organization staff, applicants, tenants, public listing/search, rent collection and refunds through provider integrations, owner expenses/deposits, and Nestora SaaS subscriptions  
**Jurisdiction baseline:** India and applicable State/local laws; Bihar is an initial operating-market review priority, not the only possible jurisdiction  
**Accountable approvers:** Indian counsel, tax/accounting professionals, Product, Security/Privacy, Finance and Operations

> **Important disclaimer:** This checklist is not legal advice, a legal opinion, a determination of statutory applicability, or proof that Nestora complies with any law. It is an issue-spotting and evidence plan for qualified Indian counsel, tax/accounting professionals and responsible operators. Applicability depends on the actual entity structure, contracts, customer journey, payment/fund flows, property locations, supplier/customer roles, data purposes and conduct—not the product's labels. Do not hard-code a statutory deadline, tax rate, retention period, registration exemption or legal conclusion from this document without current professional verification.

---

## 1. Purpose

Nestora operates across several legally distinct relationships:
- Nestora as SaaS provider to property owners/organizations;
- owners/landlords as suppliers of rental premises or services;
- tenants, rental seekers and applicants as users/consumers/data principals;
- Nestora as operator of a digital listing, search and application platform;
- payment service providers, acquiring banks and potentially onboarded merchants;
- processors/vendors supporting hosting, communications, identity, files, analytics and support;
- staff, contractors and platform administrators.

One feature can trigger more than one legal regime. A rental listing can involve marketplace disclosures, content/intermediary review, personal-data processing, misleading-advertisement risk and property-specific law. Accepting money can raise payment-system, GST, income-tax/withholding, consumer refund and accounting questions.

This document defines:
1. a decision framework for determining which legal roles Nestora actually occupies;
2. a dated legal-source snapshot with material commencement/update dates;
3. product-by-product issue checklists;
4. required contracts, controls and evidence;
5. grievance, incident and records operations;
6. owners, release gates, open decisions and change control.

## 2. As-at date and legal-source freshness

This checklist was prepared against official and primary-source material available on **30 November 2026**. Section 33 identifies the source register.

Material current-law watch items include:

| Area | Source status observed on 30 November 2026 | Nestora consequence |
|---|---|---|
| DPDP Act and Rules | Commencement is phased; selected provisions commenced earlier and many core obligations are scheduled for 13 May 2027 | Maintain a dated commencement matrix and implement the May 2027 readiness work in advance |
| Income tax | Income-tax Act, 2025 and Income-tax Rules, 2026 apply from 1 April 2026 | Do not build new production tax logic using old 1961 Act section numbers without a current mapping/transition review |
| Payment aggregators | RBI PA Master Direction, 2025 shown updated 11 November 2026 | Reassess the boundary between Nestora marketplace activity and any payment-aggregator role |
| IT intermediary rules | MeitY consolidated 2021 Rules shown updated as on 10 February 2026; amendments include 2025 and 2026 instruments | Content moderation, grievance and takedown workflows must use the current text and correct applicability |
| Bihar registration/stamp | Bihar Registration Department lists 2026 registration and stamp amendments/rules | Bihar agreement, e-stamp, registration and property workflows need a current State schedule, not a generic template |
| Cyber incidents | CERT-In Directions dated 28 April 2022 remain relevant; CERT-In's November 2026 advisory reiterates a six-hour reporting requirement for applicable incidents | Verify the reportable-incident list, point of contact, logs and reporting trigger against the current directions |

The DPDP Act/Rules commencement dates and RBI direction described below are time-sensitive legal facts. Recheck commencement notifications, Gazette instruments, regulator directions, court orders and official FAQs before each production release and after any material business-model change. A source register is not a substitute for a release-date legal update.

## 3. Product facts to validate before legal classification

The current Nestora product specification describes the following intended capabilities. These are planning facts, not evidence that functionality is live.

| Product capability | Legal classification questions |
|---|---|
| Organization account, staff and roles | Which entity contracts with each user? Who determines purposes for account, identity and staff data? |
| Public property/listing marketplace | Is Nestora an e-commerce entity, marketplace e-commerce entity, intermediary, advertising publisher, broker/agent, or more than one role depending on the activity? |
| Owner-created listings | Who verifies title/authority, price, availability, restrictions and supporting evidence? Who is the supplier? |
| Search, saves, enquiries and applications | Which user disclosures, notice/consent, grievance and anti-discrimination rules apply? |
| Viewing requests and owner responses | Is Nestora only providing software/communications or arranging/negotiating a letting? |
| Tenancy and agreement workflows | Who are the parties, who signs, what is the instrument, what State law applies, and what stamp/registration formalities are required? |
| Rent invoices and payments | Who supplies the underlying service, collects consideration, acts as merchant of record, receives funds, and issues each document? |
| Online payment provider integration | Is Nestora merely providing technology, acting as a PG/PA, acting as merchant agent, or performing another regulated activity? |
| Offline cash/bank/UPI records | Who actually receives money and confirms it? Is Nestora handling funds or only recording an owner-confirmed receipt? |
| Security deposits, deductions and refunds | Who holds the deposit, who owes it, who authorizes deductions/refunds, and where is the money held? |
| Nestora subscriptions | Which legal entity supplies SaaS, invoices the organization, receives payment and accounts for tax? |
| Analytics, logs, reports and support | Is Nestora a Data Fiduciary, Data Processor, intermediary, regulated provider or independent controller for each purpose? |

Product, Finance and Legal must sign off a current **fund-flow diagram**, **contracting-party matrix**, **data-purpose/role matrix** and **feature/jurisdiction matrix** before treating legal applicability as resolved.

## 4. Legal role and applicability decision framework

Do not infer a legal role from a product label, contract heading or third-party provider's marketing description.

For every activity, answer:
1. Which legal entity performs the activity and in whose name?
2. Which person/entity contracts with the customer, landlord, tenant, merchant or vendor?
3. Who determines why personal data is collected and how it is used?
4. Does Nestora receive, pool, control, route, settle, hold or transfer consideration for another supplier?
5. Does Nestora negotiate, arrange, recommend, advertise or facilitate a transaction beyond passive software hosting?
6. Is the underlying supply a service, a lease, a property transaction, a SaaS supply or something else?
7. Where are the property, supplier, customer, payment account and processing systems located?
8. Is the user a consumer, business, tenant, landlord, employee, minor or another defined category?
9. Is Nestora acting for itself, as agent, as marketplace operator, as processor or under a regulated-provider contract?
10. Which statute/rule/direction and version supports the conclusion?

Record the conclusion by activity, entity and jurisdiction. A single label such as “platform”, “marketplace” or “technology provider” is insufficient.

### 4.1 Roles to distinguish

| Role | Core question | Do not assume |
|---|---|---|
| Data Fiduciary | Does Nestora determine purpose and means for this processing activity under applicable data law? | That every customer dataset is merely customer-controlled |
| Data Processor | Does Nestora process data on documented instructions for another Data Fiduciary? | That a processor contract removes Nestora's own direct obligations |
| Intermediary | Does Nestora receive, store or transmit third-party electronic records or provide a service with respect to them? | That every software vendor is an intermediary for every function |
| E-commerce entity/marketplace | Does Nestora own, operate or manage a digital facility through which covered goods/services transactions occur? | That a rental listing is automatically outside e-commerce rules |
| Payment Aggregator | Does Nestora undertake regulated aggregation, receipt or settlement of funds for merchants? | That a hosted checkout automatically makes Nestora a PA—or automatically excludes it |
| Payment Gateway/technology provider | Is Nestora only providing technology under the actual contractual and technical model? | That calling the service “PG” determines the legal role |
| Agent/broker/real-estate intermediary | Does Nestora act on behalf of a party to facilitate letting or sale? | That a marketplace is passive merely because owners create listings |
| Merchant/supplier | Which entity supplies the service and invoices the customer? | That the platform is always merchant of record |
| Employer/principal | Who employs, directs and controls staff/contractors? | That outsourcing changes every employment duty |

## 5. Legal ownership and evidence model

Assign one accountable owner and one qualified reviewer for each obligation. An engineer may implement a control but must not approve a legal conclusion.

| Owner | Accountability |
|---|---|
| Board/founders/directors | Entity structure, risk appetite, statutory governance and approval of regulated business models |
| Legal/compliance lead | Legal register, applicability opinions, contracts, grievance and notice review, change monitoring |
| External Indian counsel | State/central law analysis, regulatory classification, property agreements, consumer/intermediary, DPDP and dispute advice |
| CA/tax adviser | GST, Income-tax Act 2025/Rules 2026, withholding, accounting, invoicing and returns |
| Product | Customer journeys, disclosures, consent UX, marketplace fairness and policy behavior |
| Engineering | System controls, access, audit evidence, data flows, retention/deletion implementation and change traceability |
| Security/Privacy | Risk assessment, vendor controls, breach readiness, security evidence and incident coordination |
| Finance | Fund-flow, merchant, invoice, refund, tax, settlement and reconciliation evidence |
| Operations/Support | Grievance intake, response tracking, moderation, complaints, incident escalation and customer communications |

### 5.1 Obligation register schema

Each obligation/evidence row should contain:
- obligation ID and legal topic;
- instrument, provision, official source URL and version/effective date;
- affected legal entity, activity, customer type, State and country;
- applicability result: Applicable, Not applicable, Conditional, Legal review required or Pending facts;
- written rationale and counsel/adviser reference;
- required control, policy, contract or product behavior;
- accountable owner and independent approver;
- implementation status: Not assessed, Gap, Planned, Implemented, Verified or Not applicable;
- evidence artifact path, hash/version, reviewer and review date;
- next review date, change trigger and any waiver/expiry;
- release gate and linked PR/ADR/issue.

“Not applicable” requires a documented reason and reviewer. Silence, absence of a feature or an engineering assumption is not an applicability decision.

## 6. DPDP Act, 2023 — phased commencement snapshot

The Digital Personal Data Protection Act, 2023 received assent in August 2023. The Central Government's commencement notification dated **13 November 2025 (G.S.R. 843(E))** appoints different commencement dates for different provisions.

The notification schedules:
- selected preliminary, Board, rule-making, enforcement and related provisions to commence on 13 November 2025;
- section 6(9) and section 27(1)(d) to commence one year after publication, i.e. 13 November 2026;
- sections 3–5, most of section 6, sections 7–17 and other listed provisions to commence eighteen months after publication, i.e. **13 May 2027**.

The DPDP Rules, 2025 (G.S.R. 846(E), 13 November 2025) have a matching phased schedule:
- Rules 1, 2 and 17–21 commenced on publication;
- Rule 4 is scheduled one year after publication, i.e. 13 November 2026;
- Rules 3, 5–16, 22 and 23 are scheduled eighteen months after publication, i.e. 13 May 2027.

This is a commencement map, not a statement that Nestora may ignore privacy duties until May 2027. Counsel must determine how existing law, already-commenced provisions, transition/savings provisions, contracts and sector-specific rules apply at each date. Recheck the official commencement notification and any corrigendum before relying on this table.

### 6.1 DPDP readiness checklist

- [ ] Map every personal-data field and processing purpose across account, organization, applicant, tenant, property, payment, document, notification, analytics, support and platform-admin workflows.
- [ ] Decide Data Fiduciary/Data Processor roles for each distinct purpose; do not assign one blanket role to all processing.
- [ ] Identify every Data Processor/subprocessor, hosting/backup region, support access location, analytics/communications vendor and onward recipient.
- [ ] Prepare a clear, purpose-specific privacy notice and consent experience for the applicable commencement date; keep consent separate from service terms and optional analytics/marketing.
- [ ] Define the applicable lawful basis/permission path for each purpose with counsel; a checkbox is not a universal lawful basis.
- [ ] Record consent version, notice version, language, timestamp, actor, channel, purpose and withdrawal state where consent is the applicable basis.
- [ ] Build withdrawal and preference-change behavior that satisfies the effective Act/Rules.
- [ ] Define Data Principal request intake, authentication, correction, erasure, grievance and status handling under the rules effective at the time.
- [ ] Define lawful retention exceptions and preserve only the minimum data necessary for legal claims, financial records, security and regulatory duties.
- [ ] Implement processor instructions, confidentiality, access, security, breach cooperation, deletion/return, audit and subprocessor terms.
- [ ] Assess child-data processing and age-assurance/parental-consent obligations before enabling child accounts or knowingly processing child data.
- [ ] Assess Significant Data Fiduciary classification only with counsel; do not assume Nestora is or is not one.
- [ ] Build a breach playbook aligned to DPDP commencement/Rules, CERT-In, contractual and sector-specific notification duties.
- [ ] Ensure required rights/grievance contact details are visible in the app/site when the effective rule requires them.
- [ ] Keep DPDP Board/Consent Manager requirements in a dated applicability record; do not represent Nestora as a Consent Manager unless it meets the legal role and registration conditions.
- [ ] Test deletion propagation across primary DB, object store, CDN, search index, analytics, exports, support tools, processors, replicas and restored backups/tombstones.

### 6.2 Transitional privacy law — IT Act and SPDI

The DPDP commencement notification phases section 44(2) separately. The Information Technology Act, 2000, including section 43A, and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011 therefore require a specific transitional analysis for the period before the relevant DPDP amendment commences.

Counsel must confirm:
- the operative text and exact commencement of section 44(2);
- whether/when section 43A is omitted and how existing liabilities/savings operate;
- which SPDI Rules requirements remain applicable to Nestora's current data categories and role;
- the overlap with contractual, sectoral, CERT-In and other privacy/security duties.

Do not assume the DPDP Act has already displaced every legacy IT Act/SPDI requirement.

## 7. Personal data, privacy notice and consent evidence

- [ ] Create a data inventory with data subject, purpose, field, source, recipient, location, retention trigger, risk class and owner.
- [ ] Separate identity/verification data, rental application data, tenant/tenancy data, financial data, property-owner data, staff data, telemetry and public listing content.
- [ ] Identify whether owner organizations upload personal data about tenants/applicants and document instructions/responsibilities between the organization and Nestora.
- [ ] Avoid collecting identity documents, references, family details, income information or sensitive personal data unless necessary, authorized, proportionate and retained under an approved schedule.
- [ ] Avoid using tenant/applicant data for advertising, ranking, credit scoring or unrelated analytics without a separately reviewed purpose and legal basis.
- [ ] Ensure privacy notices explain collection, purposes, disclosures, retention, rights/grievance routes, contact details and relevant processors in clear language.
- [ ] Do not combine optional marketing/analytics consent with required rent, maintenance or account functionality.
- [ ] Preserve withdrawal/opt-out evidence and apply it to future optional processing and communication systems.
- [ ] Provide an accessible, authenticated route for requests; prevent one user from receiving another tenant's data.
- [ ] Document identity verification and representative/guardian authority for requests without collecting excessive additional data.
- [ ] Maintain a legal-hold process so deletion does not destroy evidence subject to a valid obligation.
- [ ] Assess cross-border processing/support access and international transfers under the law effective at the relevant date.
- [ ] Do not represent pseudonymized data as anonymous if re-identification remains reasonably possible.
- [ ] Review data reuse for fraud detection, AI features, analytics and model training separately; do not assume product terms grant unrestricted reuse.

## 8. Child and vulnerable-user data

- [ ] Decide whether minors can browse public listings, create accounts, submit applications, become tenants or appear in uploaded household records.
- [ ] Do not use a date-of-birth field or age gate unless the product/legal need is defined.
- [ ] If a workflow knowingly processes a child's personal data, obtain specialist advice on statutory definition, verifiable parental consent, exemptions, age-assurance and evidence requirements.
- [ ] Do not use behavioral monitoring, targeted advertising or profiling involving children unless applicable law and counsel-approved conditions permit.
- [ ] Avoid collecting a child's ID or school/family details as routine application fields.
- [ ] Provide a safe, verified guardian/contact workflow where required; do not let a guardian account see unrelated tenant or co-occupant data.
- [ ] Test access, consent, deletion and support cases involving minors before launch of the relevant feature.

## 9. Marketplace and intermediary classification

Nestora's public marketplace may host owner/agent listing text, images, documents, enquiries and other third-party electronic records. Counsel must assess whether and to what extent Nestora is an “intermediary” under the Information Technology Act for each service, alongside any e-commerce-entity duties.

### 9.1 IT Act / Intermediary Guidelines checklist

Use MeitY's consolidated Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, updated as on **10 February 2026**, together with all amendments and the underlying IT Act.

- [ ] Obtain a written intermediary-status analysis for public listings, reviews, messages, documents, search, applications and other user content.
- [ ] Determine which entity is the intermediary and whether any enhanced category applies; do not assume a rental listing site is a significant social media intermediary.
- [ ] Publish required rules/user agreement/privacy policies and prohibited-content policies for the applicable category.
- [ ] Define content moderation, notice intake, escalation, preservation and appeal workflows consistent with current Rules and applicable court/government orders.
- [ ] Provide grievance officer/contact and complaint tracking if required; distinguish intermediary complaints from Consumer Protection Act/e-commerce complaints and DPDP rights requests.
- [ ] If Rule 3(2)(a)(i) applies, configure separate 24-hour acknowledgement and seven-day resolution duties for the intermediary Grievance Officer.
- [ ] If Rule 3(2)(a)(ii) applies, ensure the Grievance Officer receives and acknowledges orders, notices or directions from the Appropriate Government, a competent authority or a court; the clause states no numeric period, so do not invent one.
- [ ] Apply the 36-hour Rule 3(2)(a)(i) proviso only to the specified Rule 3(1)(b) information/link-removal requests, excluding sub-clauses (i), (iv) and (xi); do not use it as a universal content-moderation SLA.
- [ ] If Rule 3(2)(b) applies, provide a monitored two-hour remove/disable-access path for complaints by an individual or representative concerning the specified private-area, nudity, sexual-act/conduct or electronic impersonation/morphed-image content. This is an urgent action requirement, not a universal two-hour grievance-resolution period.
- [ ] If Rule 3(1)(d) applies, validate court orders or reasoned written Government/agency intimations and remove/disable access as early as possible and no later than three hours after actual knowledge; keep this distinct from user-complaint clocks. For written intimations, verify the issuing officer's written authorisation and rank (Joint Secretary/equivalent, or Director/equivalent where no officer at that rank is appointed; for police administration, each officer must be not below DIG rank and especially authorised), the statutory basis, nature of unlawful act and exact URL/identifier/electronic location. The Rules provide for monthly review by an officer not below Secretary of the concerned Appropriate Government.
- [ ] If Rule 3(1)(g) applies, preserve removed/disabled information and associated records for 180 days for investigation, or longer where a court or lawfully authorised Government agency requires it; ensure retention/restore controls do not purge the evidence early.
- [ ] Provide the Rule 3A Grievance Appellate Committee process using online dispute resolution from filing through decision, with the 30-day filing period from receipt of Grievance Officer communication and the 30-calendar-day Committee endeavour recorded separately. Obtain counsel direction for qualifying unresolved/no-communication cases; do not treat the Committee's resolution endeavour as an extension of the intermediary's original deadline.
- [ ] Keep records of complaints, notices, action, reasons, user communications and legally required preservation.
- [ ] Review current rule-specific timelines separately by notice/order type; do not put one generic takedown deadline into every workflow.
- [ ] Establish repeat-infringer, impersonation, fraud listing, illegal content and compromised-account handling.
- [ ] Do not promise safe harbour solely because terms say Nestora is a platform. Legal conditions and actual conduct must be reviewed.
- [ ] Preserve evidence and escalate urgent unlawful-content, safety, fraud and data-exposure complaints to the responsible legal/security owner.

### 9.2 Current amendment watch

MeitY's consolidated rules page identifies the 2021 Rules as updated on 10 February 2026. The Gazette records amendments including 2025 changes effective 15 November 2025 and the 2026 amendment effective 20 February 2026. Store the actual consolidated text and amendment chain in the legal register, not only the original 2021 PDF.

## 10. Consumer Protection Act and E-Commerce Rules

The Consumer Protection (E-Commerce) Rules, 2020 apply to covered goods/services bought or sold over digital/electronic networks and address marketplace and inventory models. Whether Nestora and each landlord/agent/supplier fall within each definition must be reviewed against the real transaction.

### 10.1 Applicability questions

- Does Nestora operate a digital facility through which rental services are bought/sold or otherwise transacted with consumers?
- Is Nestora a marketplace e-commerce entity, inventory e-commerce entity, intermediary, advertiser, broker or multiple roles?
- Is a landlord/agent the seller/service provider, and what information must be displayed about them?
- Does Nestora collect consideration, charge a fee, arrange a viewing/application, receive booking amounts or affect cancellation/refund rights?
- Are users acting in a personal capacity, or engaging in professional/commercial activity?
- Are cross-border entities or suppliers involved?

### 10.2 Platform and seller controls

- [ ] Display the correct legal name, principal geographic address, customer-care contact and grievance-officer information where required.
- [ ] Provide seller/landlord/agent details and required transaction/price/return/refund information for the applicable marketplace model.
- [ ] Define listing verification and evidence standards; do not publish unsupported claims about ownership, approval, safety, availability or legal status.
- [ ] Make the identity of the actual supplier/landlord and Nestora's own role clear before users submit applications or pay.
- [ ] Show total payable amount and each mandatory platform/provider charge before the user confirms payment.
- [ ] Do not use pre-ticked consent, deceptive urgency, concealed fees, forced continuity or other unfair interface practices.
- [ ] Provide accessible grievance intake, acknowledgment, investigation, response, escalation and closure evidence.
- [ ] Ensure refunds/cancellations follow applicable law, contract and provider rules; do not promise Nestora can refund money it does not hold or control.
- [ ] Avoid cancellation charges or asymmetric cancellation terms without legal and consumer-policy review.
- [ ] Provide a process to handle misleading, duplicate, unavailable or impersonated listings and supplier non-response.

### 10.3 Grievance operation

For covered e-commerce entities, Rule 4(4)–(5) of the Consumer Protection (E-Commerce) Rules, 2020 requires an adequate grievance mechanism, a grievance officer and acknowledgment within 48 hours and redressal within one month from receipt. Applicability to each Nestora legal entity, rental activity, supplier and complaint requires qualified Indian counsel. The Consumer Protection (E-Commerce) (Amendment) Rules, 2026 (G.S.R. 789(E), 9 September 2026) commence on **1 January 2027**: amended Rule 4(5) additionally requires the officer to provide the complainant a copy of the complaint as recorded by the officer; amended Rule 4(7) makes National Consumer Helpline convergence partnership mandatory for covered e-commerce entities. Until 31 December 2026 the original Rule 4(7) best-efforts wording remains the applicable text, subject to any further amendment. Do not activate future-effective controls early or miss the commencement cutover. See `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md` for effective-date, receipt, clock, evidence, escalation and release controls. This is a conditional obligation, not a conclusion that Nestora is covered.

Required evidence:
- dated applicability opinion by legal entity, service/activity, supplier and consumer category;
- public grievance officer details, formal appointment, deputy/continuity owner and designated owner;
- authoritative receipt timestamp, channel basis, immutable original complaint and applicable instrument/policy version;
- 48-hour acknowledgement and one-calendar-month redressal deadline evidence, only where covered;
- from 1 January 2027, copy of complaint as recorded by officer and NCH partnership/convergence evidence where covered;
- ticket timestamp, acknowledgment, issue category and assigned investigator;
- supplier/owner response and evidence;
- consumer communication, decision, refund/cancellation action where applicable;
- aging/escalation report and periodic compliance review.

## 11. Dark patterns, advertising and marketplace fairness

- [ ] Review web and mobile flows against the Guidelines for Prevention and Regulation of Dark Patterns, 2023 and current subsequent guidance.
- [ ] Review forced action, basket sneaking, interface interference, drip pricing, false urgency/scarcity, confirm shaming, subscription traps, bait-and-switch, hidden cancellation and misleading countdowns.
- [ ] Make subscription renewal, trial end, price, recurring billing, cancellation and downgrade behavior clear before purchase.
- [ ] Ensure optional consent is not bundled into unrelated actions.
- [ ] Verify property photos, floor plans, amenities, address, rent, deposit, availability date and promotional claims are accurate/current.
- [ ] Label sponsored/promoted placement where required and keep ranking criteria reviewable.
- [ ] Do not fabricate reviews, ratings, user activity, scarcity or application interest.
- [ ] Provide a channel to correct a listing and keep evidence of material changes.
- [ ] Require legal review of claims such as “verified”, “guaranteed”, “RERA approved”, “police verified”, “safe”, “best price” or “zero risk” before they appear in marketing/UI.

## 12. Rental, tenancy and property law

Rental rules depend on the property location, parties, type of premises, term, purpose and applicable central/State/local law. Nestora must not issue one generic “India rental agreement” as legally sufficient for every property.

### 12.1 Owner and property authority

- [ ] Determine evidence required to establish that the person creating a listing owns the property or is authorized to lease/manage it.
- [ ] Verify identity and signing authority of an owner, co-owner, company, power-of-attorney holder or property manager as appropriate.
- [ ] Review multiple owners, inherited property, company ownership, trusts, powers of attorney, mortgages, restrictions, society/association rules and disputed title.
- [ ] Keep verification status, reviewer, evidence source/date and limitations. Do not claim title certification unless legally qualified and actually performed.
- [ ] Define when listings must be rejected, paused or referred for legal review.
- [ ] Avoid collecting full title deeds or identity documents if a less intrusive verification method is sufficient.

### 12.2 Lease/rent terms and State law

- [ ] Build a jurisdiction matrix by State/Union Territory and, where needed, municipality/local authority.
- [ ] Identify applicable rent-control/building/tenancy legislation, exemptions, premises categories, fair-rent rules, eviction grounds/process, deposits, notices, repairs and tenant protections.
- [ ] Review Bihar law separately for properties in Bihar, including current local rent/building-control law and later amendments.
- [ ] Determine which agreement terms can be standardized and which must be State/property specific.
- [ ] Review residential vs commercial, furnished vs unfurnished, short-stay vs long-term, company let, agricultural/industrial and mixed-use classifications separately.
- [ ] Validate notice periods, renewal, lock-in, termination, rent escalation, late fees, maintenance, utilities, subletting, possession, deposit deductions, dispute forum and handover terms.
- [ ] Do not implement automatic eviction, lockout, utility disconnection, deposit forfeiture or punitive late-fee mechanisms without legal review.
- [ ] Do not treat a platform workflow status as a legal determination of possession, tenancy or eviction.

### 12.3 Registration Act and State stamp requirements

The Registration Act, 1908 includes compulsory registration rules for certain immovable-property instruments, including leases from year to year, for a term exceeding one year, or reserving yearly rent. The Act also addresses the consequence of non-registration. State amendments, exemptions, instrument characterization and stamp legislation must be checked for the actual document.

- [ ] Determine registration requirements for each lease/agreement type and term.
- [ ] Determine stamp duty, e-stamp/franking, payment method, valuation basis, late/deficit duty consequences and who pays.
- [ ] Determine whether notarization is required, optional, insufficient or not relevant for the selected document.
- [ ] Validate State registration portal, witnesses, appearance, biometrics, document upload and appointment requirements.
- [ ] Store registration number, registrar office, execution/registration dates, stamp certificate/evidence and certified copy where applicable.
- [ ] Do not present a notarized or digitally signed agreement as a substitute for compulsory registration or correct stamp duty.
- [ ] Recheck Bihar's current registration rules and stamp amendments before releasing Bihar lease workflows. The Bihar Registration Department lists 2026 registration and stamp instruments; exact instrument applicability and current rates require State counsel review.
- [ ] Do not hard-code stamp duty, registration fee, rebate, e-stamp vendor, document class or valuation rates from an old static table.

## 13. Electronic contracts, e-signatures and evidentiary records

The Information Technology Act, 2000 recognizes electronic records, electronic signatures and contracts formed through electronic means in specified circumstances. Its First Schedule excludes specified documents/transactions. Electronic formation alone does not waive stamp duty, registration, witness, notarization, identity, capacity or other legal formalities.

The Bharatiya Sakshya Adhiniyam, 2023 includes rules for electronic/digital records and their admissibility, including section 63 requirements.

- [ ] Obtain counsel's view on whether each lease, consent, authorization, mandate, receipt, payment instruction and account agreement may be executed electronically in the proposed way.
- [ ] Select the appropriate signature method for each document class; do not equate an OTP click, typed name, image of a signature, Aadhaar eSign, DSC and provider audit trail without legal review.
- [ ] Confirm signer identity, authority, intent, document version, opportunity to review, explicit acceptance and contemporaneous timestamp.
- [ ] Bind the signed event to the exact immutable document hash/version; prevent post-signature editing.
- [ ] Preserve original rendered document, machine-readable source, signer sequence, verification method, timestamp/timezone, delivery events, certificate/audit trail and hash.
- [ ] Retain evidence needed to produce the record and any legally required section 63 certificate/evidence under applicable procedural rules.
- [ ] Record who generated, sent, presented, signed, witnessed, countersigned and stored the document.
- [ ] Make failed/declined/expired signature states distinct from executed documents.
- [ ] Keep translated/courtesy copies separate from the authoritative signed version.
- [ ] Define correction/reissue workflow. Never mutate completed signed content.
- [ ] Test export, integrity verification, retrieval, access logging and evidence preservation.

## 14. RERA and real-estate agent activity

The Real Estate (Regulation and Development) Act, 2016 includes registration requirements for real-estate agents facilitating sale or purchase of specified plots/apartments/buildings in registered real-estate projects. A rental-only discovery workflow should not be assumed to trigger or to be exempt from every RERA obligation without examining the activity.

- [ ] Confirm whether Nestora ever lists property for sale, facilitates purchase, receives sale consideration, negotiates sale terms or acts on behalf of a promoter/buyer.
- [ ] If sale/purchase activity is introduced, determine project registration, real-estate-agent registration, disclosures, advertising, recordkeeping, complaint and State RERA obligations before enabling it.
- [ ] Determine whether an owner/agent using Nestora requires separate registration or disclosure.
- [ ] Do not display a RERA registration number or approval badge without validating number, project/entity, scope and current status.
- [ ] Keep rental-only and sale/purchase features separated in product and contracts if their legal treatment differs.

## 15. RBI payment-system and payment-aggregator boundary — release-critical

RBI's **Master Direction on Regulation of Payment Aggregators, 2025**, shown by RBI as updated on **11 November 2026**, applies to entities undertaking PA business. It includes merchant due diligence, dispute handling, risk/security, settlement/escrow and operational requirements. It also states that a PA business shall not carry out marketplace business.

**This is a critical product-architecture decision for Nestora.** Nestora's planned product combines a rental marketplace with payment flows. Before implementing or enabling rent collection, counsel must determine whether the actual Nestora entity or any group entity performs PA business, whether the payment flow is exclusively through a separately authorized PA, and whether the structure satisfies the current RBI direction. Do not assume that using a gateway SDK, calling the product a technology platform or signing a provider contract resolves the issue.

### PA and PG are functionally distinct roles under the RBI Direction

The Direction defines the roles by what the entity actually does (paragraph 4):

- **Payment Aggregator (PA):** an entity that facilitates aggregation of customer payments to merchants through one or more payment channels and subsequently settles the collected funds to those merchants (paragraph 4(i)).
- **Payment Gateway (PG):** an entity that provides technology infrastructure to route and facilitate payment processing without any involvement in handling funds (paragraph 4(j)).

The Direction then makes the consequences explicit:

- A PA shall aggregate funds **only for a merchant with whom it has a contractual relationship** (paragraph 10(a)).
- A PA business **shall not carry out marketplace business** (paragraph 10(b)).
- A PG, as defined in paragraph 4(j), does not fall within the scope of this PA Master Direction, though RBI encourages PGs to adopt its baseline technology recommendations (paragraph 10(g)).
- A PA may avail PG services, subject to the applicable outsourcing directions (paragraph 10(h)). The use of a PG by a PA does not turn the PA's own aggregation and settlement activity into mere gateway technology.

**Do not classify Nestora from a checkout label, Razorpay SDK, payment-provider brand, payment page, or provider onboarding status.** Determine the role of each actual legal entity from its contracts and conduct. In particular, document who contracts with the tenant and owner, who is the merchant for the underlying rent/service, which entity is the PA (if any), which entity supplies PG technology, whose provider/merchant account is used, where funds settle, who owns the destination account, and who can hold, split, net, deduct, delay, redirect or otherwise control funds. A provider's PA/PG status does not by itself determine Nestora's separate role.

Nestora's PA/PG classification is **unresolved and must remain a legal release gate**. This section records the regulatory test; it does not conclude that Nestora is a PA, a PG, exempt from PA requirements, or permitted to collect or settle funds. Qualified Indian counsel must classify each flow and each relevant entity using the actual product journey, contracts, provider product and end-to-end funds movement.

### 15.1 Required fund-flow classification

For each payment type (rent, deposit, application/viewing fee if any, SaaS subscription, refund, payout, owner expense):
- [ ] Identify payer, actual supplier/merchant, merchant of record, payment provider, acquiring bank, settlement beneficiary and account owner.
- [ ] Draw every step from payment initiation to capture, clearing, settlement, bank credit, refund and dispute.
- [ ] State who receives, pools, controls, holds, routes, settles or can redirect funds at each point.
- [ ] Identify whether Nestora can change beneficiary, split payment, deduct a fee, delay payout, net funds or hold money.
- [ ] Confirm merchant onboarding/KYC, agreement, bank-account verification and provider due-diligence responsibility.
- [ ] Determine whether offline cash/bank/UPI features merely record owner-confirmed receipts or whether Nestora receives/controls funds.
- [ ] Keep security deposits out of Nestora custody unless the complete legal and regulatory model is separately approved.
- [ ] Obtain a written legal/payment-provider classification for Nestora and every group/contracting entity.

### 15.2 PA-specific controls if applicable

If counsel concludes an entity undertakes PA business, no PA capability may go live until the entity and structure meet the then-current RBI authorization and all applicable requirements, including:
- [ ] Authorization/eligibility, capital/net-worth and ongoing regulatory conditions.
- [ ] Board-approved governance, risk, information-security and fraud frameworks.
- [ ] Merchant due diligence and KYC/beneficial-owner checks.
- [ ] Merchant agreements and clear responsibility for refunds, failed transactions, disputes, settlement and reconciliation.
- [ ] PA grievance officer and escalation mechanism.
- [ ] Permitted escrow-account structure, fund segregation, credits/debits, daily balances and settlement timelines.
- [ ] Applicable FIU-IND registration/AML reporting obligations for a non-bank PA.
- [ ] Applicable payment-system data-storage and cybersecurity audit requirements.
- [ ] PCI DSS/PCI-SSF and provider/bank security responsibilities as applicable.
- [ ] Prohibition on the PA business carrying out marketplace business, with exact corporate/business separation implications determined by counsel.
- [ ] No third-party merchant payout, netting, split, hold or use of escrow outside permitted directions.

### 15.3 If Nestora is not a PA

- [ ] Use an authorized provider under a contract that clearly identifies the regulated provider and merchant.
- [ ] Do not take possession/control of funds through Nestora bank accounts or non-approved settlement arrangements.
- [ ] Do not represent Nestora as holding a regulated payment authorization.
- [ ] Ensure the provider directly onboards the merchant where required and confirms the permitted sub-merchant/platform model.
- [ ] Confirm permitted marketplace/platform involvement and merchant-of-record disclosures.
- [ ] Review outsourcing, data access, incident support, settlement statements, refund authority and termination/portability.
- [ ] Maintain payment attempts, receipts, allocations and reconciliation records without confusing them with custody or settlement authority.

### 15.4 Release decision packet and capability-by-capability classification

The classification must be recorded separately for each actual flow; a single generic “Nestora payments” conclusion is insufficient. At minimum create separate entries for:

| Flow | Facts counsel/Finance must classify | Default engineering control until approved |
|---|---|---|
| Tenant rent paid online to a landlord/owner | Supplier/merchant, payer, merchant of record, provider/acquirer, settlement beneficiary, who receives/controls funds, merchant onboarding and PA/marketplace relationship | Live collection disabled |
| Security deposit | Legal debtor/creditor, custody/account holder, segregation, refund/deduction authority, dispute handling and insolvency treatment | No Nestora custody/holding; no live collection |
| Offline cash/bank/direct UPI recorded in Nestora | Who physically receives funds, who controls the account/cash, whether Nestora only stores an owner attestation/evidence or performs receipt/settlement activity | Record-only mode; no Nestora receipt, custody, routing or settlement |
| Application/viewing/other tenant fee | Actual supplier, fee recipient, consideration purpose, refund terms, tax and marketplace/e-commerce role | Disabled until separately approved |
| Landlord/owner payouts, splits, netting or fee deductions | Whether Nestora/provider can direct, pool, delay, split, net or redirect funds; settlement accounts and permitted provider product | No payout/split/netting capability |
| Nestora SaaS subscription | Contracting/supplying entity, merchant of record, own-account payment flow, GST/invoice and provider account | Separate product and ledger; does not authorize landlord collections |

For each row, the decision packet must include:

1. Exact legal entity name(s), registration identifiers and group relationship; contracting party for each customer/merchant.
2. Current product journey, contracts/terms, UI disclosures, API sequence and technical account-control description.
3. Funds-flow diagram from payer initiation through authorization/capture, provider/acquirer processing, settlement, bank credit, refund and dispute. Label every account owner and every party with operational control.
4. Written counsel conclusion on relevant RBI PA/PG/payment-system, marketplace/e-commerce, agency and other applicable classifications; identify the instruments and versions relied upon and unresolved assumptions.
5. Written provider confirmation of approved product, merchant/sub-merchant model, onboarding/KYC allocation, settlement destination, refunds, chargebacks, data access and prohibited use.
6. Finance/CA sign-off on merchant accounting, GST/ECO/TCS/section 9(5), withholding, invoice issuer, fee/tax, settlement, refund and reconciliation treatment, where applicable.
7. Security sign-off on provider credentials, payment data, webhook, access, incident, audit and outsourcing controls.
8. Product/Engineering sign-off that the implemented flow and disclosures match the approved facts and that the live capability is technically disabled outside the approved scope.
9. Approval date, reviewer identity, evidence links/hash, affected release SHA, capability flag, jurisdiction, review expiry/next review and change triggers.

**Approval is flow-specific and time-bounded.** Re-open it when the legal entity, provider product/contract, merchant onboarding, settlement beneficiary, account ownership, custody/control, split/netting, fees, refund path, customer journey, property/service category or applicable law changes. A change to any such fact automatically blocks the affected live capability pending review.

A provider's general statement that it is “RBI authorised” does not establish that Nestora's exact marketplace/funds-flow arrangement is permitted. Obtain provider confirmation for the contracted product and exact merchant model; counsel determines Nestora's legal position. Do not treat a provider's regulatory status as a substitute for Nestora's own classification.

If counsel identifies a PA business and a marketplace business in the same entity or group arrangement, do not assume that separate brands, bank accounts, subsidiaries or contracts automatically resolve the restriction. Obtain specific advice on the actual entity/control structure and any required separation before implementing the capability.

If counsel determines a flow is outside PA activity, record the facts and reasoning supporting that conclusion. Continue to apply all other applicable payment, consumer, tax, privacy, security and contractual requirements; “not a PA” is not a blanket exemption.

## 16. Payment security, refunds, disputes and payment data

- [ ] Confirm which party is responsible for authentication, fraud monitoring, merchant risk, dispute management, chargeback response and customer refund.
- [ ] Obtain provider's current terms, product approval, API/SDK requirements, merchant onboarding and settlement schedule.
- [ ] Do not store card number, CVV, UPI PIN, net-banking credentials or provider secrets.
- [ ] Use hosted/tokenized provider components where possible and document PCI scope with the acquirer/provider.
- [ ] Never mark payment complete based only on browser/app return, screenshot, client callback or user assertion.
- [ ] Verify signed webhooks, amount, currency, merchant, order/payment identity and provider state.
- [ ] Preserve unknown payment outcomes for reconciliation; prevent a second order/charge until the original intent is resolved.
- [ ] Ensure refunds follow provider/RBI/customer contract rules and go to the original payment method unless a legally permitted and provider-approved alternative applies.
- [ ] Publish charges, platform fees, processing fees, deductions and settlement timing before payer confirmation.
- [ ] Reconcile provider, Nestora and bank records; keep evidence for failed transactions, delays, duplicate captures, refunds and chargebacks.
- [ ] Verify whether payment-system data localization applies to Nestora directly, its provider, or any outsourced service; do not assume all Nestora data is subject to one blanket residency rule.
- [ ] Review RBI's November 2026 cyber-resilience direction for non-bank payment-system operators if Nestora or a group entity falls within scope.

## 17. GST and indirect-tax classification

GST treatment is transaction-specific. Nestora may have distinct supplies: SaaS subscriptions, platform/advertising fees, marketplace facilitation, payment/collection services (if any), landlord rental supplies and other services. GST treatment of residential/commercial letting, owner status, supplier registration, marketplace involvement and consideration collection must be determined by a qualified GST adviser.

### 17.1 Supply and entity map

- [ ] Identify each supplier, recipient, place of supply, nature of supply, consideration and contractual obligation.
- [ ] Determine whether Nestora supplies SaaS, marketplace services, commission, payment facilitation, advertising, property management or another service.
- [ ] Determine whether landlord supplies a lease/rental service and how property use, recipient status and premises classification affect tax treatment.
- [ ] Review residential dwelling vs commercial property, registered/unregistered supplier, company/individual owner, short stay/long stay and other relevant categories.
- [ ] Determine place of supply, intra/inter-State treatment, registration location and whether distinct persons/establishments exist.
- [ ] Identify any reverse-charge, exemption, zero-rated, export, import or notified e-commerce-service treatment.
- [ ] Do not assume all rent is GST-exempt, all commercial rent is taxable, or all marketplace fees have the same classification.

### 17.2 E-commerce operator, TCS and section 9(5)

The CGST framework defines an electronic commerce operator broadly by ownership, operation or management of a digital/electronic platform. CBIC guidance explains that section 52 TCS is linked to taxable supplies made through an ECO where consideration is collected by that operator, while section 9(5) shifts tax liability to an ECO for specified notified services.

- [ ] Obtain written analysis of whether Nestora is an ECO for each transaction path.
- [ ] Determine whether Nestora is required to register as an ECO and whether suppliers using the platform have registration obligations or applicable service exemptions.
- [ ] Determine whether consideration is collected by Nestora or directly by a PA/merchant; document actual technical and contractual behavior.
- [ ] Check current section 52 TCS rates, taxable net value, exclusions, GSTR-8, reconciliation and remittance procedures if applicable.
- [ ] Check whether any rental/marketplace service is currently notified under section 9(5); do not infer from a different industry.
- [ ] Review Central, Bihar SGST, IGST rules, notifications and amendments. A Bihar GST amendment effective 1 November 2026 appears in the State Gazette; tax counsel must assess whether any provision applies to Nestora's actual service model.
- [ ] Build TCS only after confirming supplier class, taxable supply, consideration collection, registration and reporting obligations.

### 17.3 Invoices, credit/debit notes and e-invoicing

- [ ] Identify who issues the tax invoice for every supply and in whose legal name/GSTIN.
- [ ] Apply current CGST Rules (including tax invoice particulars, time of issuance, credit/debit notes, bill of supply and records) to the correct supplier.
- [ ] Determine e-invoice applicability, turnover history, exemptions, notified classes and effective-date rules using current Gazette notifications.
- [ ] Preserve financial and tax document sequence, unique numbering, cancellation and credit-note linkage.
- [ ] Show GST separately only where supplier's tax treatment supports it; do not let the platform generate a landlord's tax invoice on its own behalf.
- [ ] Separate Nestora SaaS invoices from rent invoices, deposits, provider receipts and owner expense records.
- [ ] Keep tax code/rate configuration effective-dated and approved by Finance; do not infer tax from product category or customer locale.

## 18. Direct tax, withholding and Income-tax Act transition

The Income-tax Act, 2025 came into force on **1 April 2026** and the Income-tax Rules, 2026 were notified on 20 March 2026. New compliance logic must use the current Act/Rules, forms and transition/savings provisions. Do not copy old Income-tax Act, 1961 section references into new Nestora workflows without a documented mapping and adviser approval.

- [ ] Map whether Nestora, property owners, vendors, service providers and payees are individuals, firms, LLPs, companies, trusts or other tax persons.
- [ ] Determine tax deduction/collection at source obligations for rent, professional/contractual services, vendor payments, commissions, marketplace charges and other payments.
- [ ] Review whether Nestora is payer, collection agent, reporting intermediary or merely software recordkeeper for each flow.
- [ ] Determine PAN/TAN, withholding rate, threshold, timing, deposit, statement, certificate, correction and reporting duties under the 2025 Act/2026 Rules.
- [ ] Determine whether owner/tenant rent transactions require tax information or certificates from Nestora; do not promise tax credit or deduct tax without the correct legal role.
- [ ] Reconcile owner-direct collection, provider settlement, platform commission, refund, credit note and withholding records.
- [ ] Maintain tax registration, return, payment, withholding and audit trails for the Nestora entity.
- [ ] Assess permanent establishment, withholding, export of services and cross-border payments only if the actual structure/customer/provider footprint makes them relevant.
- [ ] Keep tax rule changes in reviewed, effective-dated configuration and test prior-period treatment.

## 19. Property, municipal and operational permissions

For every property location and category, counsel/operations must determine whether local authorization, registration, tax, safety or occupancy requirements apply.

- [ ] Confirm property-use classification, zoning/land use and local authority restrictions.
- [ ] Review building completion/occupancy certificate, fire and life safety, structural or lift certificates where relevant to building/use.
- [ ] Review municipal property tax, water/sewerage, electricity, waste, signage and local trade/license requirements where applicable.
- [ ] Review society/association restrictions, commercial-use restrictions and short-term/hostel/PG rules.
- [ ] Check whether owner/agent or property manager needs local license or registration for the activity being performed.
- [ ] Confirm whether tenant police verification, guest/foreigner reporting or other local safety procedures apply in the relevant jurisdiction and for the specific accommodation.
- [ ] Do not market a property as legally approved, fire-compliant, safe, authorized or verified without documented basis.
- [ ] Assign responsibility between owner, property manager and Nestora in contracts and operational UI; a contractual allocation does not remove a statutory duty where law imposes it directly.

## 20. Employment, contractor and workplace obligations

Only enable employer/staff workflows after the relevant employing entity and workforce model are known.

- [ ] Identify direct employees, contractors, consultants, agents, gig workers and outsourced support personnel.
- [ ] Determine applicable Central/State employment, wage, social-security, workplace safety, shops/establishments and professional-tax rules for each work location/entity.
- [ ] Review employment/contractor agreements, confidentiality, IP assignment, acceptable-use, monitoring notice and exit procedures.
- [ ] Review POSH Act applicability and required Internal Committee/complaint mechanisms where thresholds and conditions are met.
- [ ] Define access termination, asset return, credential revoke, data return/deletion and investigation hold on worker exit.
- [ ] Ensure landlord/organization staff are not incorrectly represented as Nestora employees or vice versa.
- [ ] Avoid using a role label in software to determine legal employment classification.

## 21. Notifications, marketing, SMS and communications

- [ ] Separate service/security messages from promotional/commercial communications.
- [ ] Confirm applicability of TRAI TCCCPR 2018 and current directions for bulk SMS/calls; register as Principal Entity where required.
- [ ] Confirm sender headers, content templates, consent templates, telemarketer/aggregator and telecom-provider responsibilities before production messaging.
- [ ] Obtain/record customer consent for commercial communications as required; honor preferences and suppression lists.
- [ ] Validate message categorization with the telecom provider; do not assume an OTP, payment reminder, rent notice or marketing offer is categorized by the product team.
- [ ] Keep OTP, reset, payment and account-security templates separate from marketing templates.
- [ ] Keep evidence of template versions, recipient, purpose, provider status, delivery event and preference state.
- [ ] Do not expose sensitive tenant, property, payment or identity details in push/SMS lock-screen previews.
- [ ] Review email, WhatsApp/business messaging, automated calling and third-party support channel terms separately.
- [ ] Provide opt-out/complaint routes for channels and message classes where applicable.

## 22. Cybersecurity, CERT-In and incident reporting

CERT-In Directions dated 28 April 2022 apply to specified entities, including service providers, intermediaries, data centres and body corporates within the stated scope. They include designated point-of-contact, incident reporting and logging requirements. CERT-In's 20 November 2026 advisory reiterates the six-hour reporting requirement for applicable incidents and emphasizes payment-workflow verification.

- [ ] Counsel/Security must determine which Nestora entities and outsourced providers are in scope and name a CERT-In point of contact where required.
- [ ] Maintain incident taxonomy mapped to the current CERT-In list and applicable reportability.
- [ ] Prepare a 24x7 escalation path so applicable reporting deadlines can be met; ordinary business-hour support may be insufficient.
- [ ] Preserve ICT logs for the required rolling period and Indian-jurisdiction requirement where applicable; confirm all systems, vendors and exact scope.
- [ ] Ensure server, application, database, authentication, network, cloud, administrator, payment, support and worker logs are protected against alteration and access-controlled.
- [ ] Maintain a current asset/API/third-party integration inventory.
- [ ] Require MFA, least privilege, secrets management, key rotation, maker-checker for sensitive payment/beneficiary changes and independent reconciliation.
- [ ] Preserve evidence, timeline, affected systems, data subjects, payment references, provider logs and decision records.
- [ ] Coordinate CERT-In, DPDP, RBI/PA/acquirer, law-enforcement, consumer, contractual and other notifications according to each applicable trigger; one filing does not automatically satisfy another.
- [ ] Keep a legal-approved notification decision log, including why a regulator/customer/vendor notice was or was not required.
- [ ] Conduct incident and payment-fraud drills before production.

### 22.1 Payment-workflow integrity

CERT-In's November 2026 advisory highlights attacks that alter business records/approval relationships and then use legitimate payment processes. For Nestora:
- independently verify owner bank/beneficiary changes;
- bind payment instructions to approved records and operation versions;
- require independent review for payout/beneficiary/merchant changes;
- do not allow one compromised control plane to alter both the source instruction and its verification evidence;
- preserve tamper-resistant audit logs and perform independent reconciliation.

## 23. Intellectual property, user content and software licensing

- [ ] Secure ownership/assignment of Nestora code, designs, brand, domain, documentation and contractor deliverables.
- [ ] Review trademarks and brand clearance before commercial release.
- [ ] Maintain an open-source/software bill of materials and comply with license notices, attribution, copyleft, source-disclosure and distribution duties as applicable.
- [ ] Obtain lawful licence/permission for property photos, floor plans, maps, logos, video, descriptions and third-party content.
- [ ] Define a user-content licence limited to hosting, display, moderation, search, derivative resizing and agreed platform operations; do not claim ownership of user content without advice.
- [ ] Provide copyright/trademark complaint route and evidence-based takedown/counter-notice process.
- [ ] Review mapping, geocoding, fonts, stock images, property data feeds, analytics and AI/translation vendor terms.
- [ ] Avoid training or fine-tuning models on private tenant, applicant, identity or financial records without separate legal basis and approval.

## 24. Vendor, processor, outsourcing and cross-border controls

For each hosting, database, storage, backup, analytics, email, SMS, OTP, payment, identity, support, monitoring, AI and translation vendor:

- [ ] Identify exact contracting entity, service, processing purpose, subprocessor and location.
- [ ] Review security certifications, audit rights, incident notice, access controls, encryption, availability, vulnerability management and business continuity.
- [ ] Review DPA/processor instructions, confidentiality, security, subprocessors, rights, incidents, retention, deletion and assistance obligations.
- [ ] Review cross-border access/transfers and applicable sector-specific localization rules.
- [ ] Review payment-provider authorization, outsourcing, PA/PG role, merchant onboarding, fund flow, refund and settlement responsibilities.
- [ ] Verify contractual right to obtain logs, incident evidence, customer complaints, transaction references and deletion confirmation.
- [ ] Require prior notice/approval for material subprocessor, data-location, service-scope or ownership changes.
- [ ] Maintain vendor inventory with review date, risk tier, contract expiry and exit plan.
- [ ] Do not treat vendor marketing statements as legal certification.
- [ ] Ensure critical data can be exported/recovered and provider termination does not destroy statutory records.

## 25. Data retention, deletion, legal hold and records

This section is an evidence/control checklist, not a schedule of statutory retention periods.

- [ ] For each data/document category, define legal purpose, owner, retention start event, minimum/maximum period, legal basis, deletion method and hold exception.
- [ ] Obtain Finance/Legal approval for accounting, tax, payment, KYC/merchant, contract, employment and dispute records.
- [ ] Keep identity documents and verification artefacts only as long as necessary and legally permitted; restrict access.
- [ ] Separate operational logs, audit logs, product analytics, consent records, payment records and statutory books.
- [ ] Preserve source and transaction evidence where required; use immutable correction/reversal rather than erasing financial history.
- [ ] Implement legal-hold scope, authorizer, reason, custodians, review/expiry, release and audit.
- [ ] Ensure processors, analytics providers, search indexes, object-store derivatives, exports and backups participate in deletion workflows.
- [ ] Keep deletion tombstones or equivalent durable controls so restores do not reintroduce deleted data contrary to approved policy.
- [ ] Review CERT-In log retention separately from privacy erasure and other statutory record requirements; resolve conflicts through counsel, not by deleting or retaining everything indefinitely.
- [ ] Provide access/export/correction/erasure routes only to authenticated and properly scoped requesters.
- [ ] Test restoration, backup expiration and legal-hold preservation.

## 26. Contracts and legal-document inventory

Counsel must review and version all customer/partner-facing documents. At minimum:

| Document | Parties / purpose | Required review |
|---|---|---|
| Website/app Terms of Use | Public visitors and account holders | Platform role, acceptable use, liability, disclaimers, governing law, dispute process |
| Privacy Notice | Data subjects | Purposes, data categories, roles, processors, rights, contact and retention |
| Owner/Organization SaaS Agreement | Nestora and organization | Subscription, availability, permitted use, staff, owner responsibilities, payments, data, indemnity |
| Landlord/Marketplace Terms | Owner/agent and Nestora | Listing accuracy, authority, fees, responsibilities, moderation, consumer disclosures |
| Tenant/Applicant Terms | Tenant/applicant and Nestora/owner as applicable | Service boundary, application, privacy, payment, contact, dispute and grievance |
| Listing Content Policy | Owner/agent and public marketplace | Accurate claims, prohibited content, evidence, removal/appeal |
| Payment/PA/PG Agreement | Nestora, provider, merchant and bank as applicable | Roles, merchant onboarding, custody/funds, settlement, refunds, disputes, liability and data |
| Processor/DPA Agreement | Nestora and processors | Instructions, security, subprocessors, rights, incidents, retention and deletion |
| Vendor/Outsourcing Agreement | Nestora and supplier | SLA, security, audit, business continuity, IP and exit |
| Employment/Contractor Agreement | Employing entity and individual | Status, confidentiality, IP, conduct, access and exit |
| Rental/Lease Agreement | Landlord and tenant | State-specific terms, stamp, registration, signatures, possession, deposit and dispute |
| Digital Signature/Evidence Agreement | Signers and signing provider | Identity, evidence, timestamps, storage, audit, validity and retention |
| Grievance/Refund/Dispute Policy | Consumer/user, seller and platform | Roles, intake, response, refund, escalation and evidence |
| Marketing/Communication Consent | User and sender | Purpose, channels, preference, withdrawal and proof |
| Cookie/SDK/Analytics Notice | Visitor/user | Identifiers, purpose, consent and third-party transfers where applicable |

Every document needs version, effective date, approving counsel, locale/language, display/acceptance evidence and change history. Existing signed documents remain tied to the version accepted at the time.

## 27. Grievance, complaints and dispute operations

- [ ] Identify separate consumer, intermediary/content, privacy/Data Principal, payment, landlord-tenant, subscription, security and employment complaint types.
- [ ] Publish legally required contact/officer details for each applicable role.
- [ ] Use common intake only if case types preserve separate statutory clocks, owners, privacy scopes and appeal paths.
- [ ] Capture received timestamp, channel, category, claimant identity/authority, relevant property/organization/payment and requested resolution.
- [ ] Acknowledge within the applicable deadline; maintain an escalation queue before deadline breach.
- [ ] Preserve investigation notes, evidence, owner/provider responses, decisions, remedy, communications and closure reason.
- [ ] Keep support access read-only and case-scoped by default; no silent impersonation or tenant-document browsing.
- [ ] Escalate disputes involving eviction, property title, safety, fraud, discrimination, privacy breach, regulator notice or payment loss to qualified counsel/incident lead.
- [ ] Do not promise a statutory outcome or admit liability without the designated approver.
- [ ] Report complaint volume, aging, repeat patterns and unresolved high-risk matters to management.

## 28. Legal and regulatory change monitoring

Assign a named owner to monitor:
- Gazette of India and State Gazettes;
- MeitY/DPDP notifications, Rules, Board actions and commencement orders;
- RBI directions, circulars, FAQs and payment-system updates;
- CERT-In directions/advisories;
- CBIC/GST Council/GST portal notifications and circulars;
- Income Tax Department, CBDT, Finance Act, Rules and forms;
- Consumer Affairs/CCPA rules, guidelines and advisories;
- TRAI/DoT telecom communications rules;
- Ministry of Housing and Urban Affairs/RERA and State RERA;
- State registration, stamp, rent-control, municipal and police notifications;
- relevant court/tribunal decisions.

For every change:
1. Capture instrument number, issuing authority, publication date and effective date.
2. Confirm whether the change is proposed, notified, commenced, stayed, amended or repealed.
3. Identify affected Nestora entity, product, jurisdiction, data flow, contract and code.
4. Obtain counsel/tax advice for applicability.
5. Create an impact assessment, decision record, implementation tasks and evidence requirements.
6. Update policy, contracts, configuration, UI, API, data retention and training.
7. Test the change and record production rollout date.
8. Preserve prior rule version for historical transactions and audit.

Do not use a news summary or search snippet as legal truth when an official Gazette/regulator instrument is available.

## 29. Release gates and no-go conditions

A feature cannot ship merely because its code and tests pass.

### 29.1 Company/platform launch gate

- [ ] Contracting entity and jurisdiction are approved.
- [ ] Marketplace/intermediary/e-commerce applicability is documented.
- [ ] Consumer grievance and listing disclosure requirements are ready where applicable.
- [ ] Privacy role map, notice, consent/purpose, vendor list and retention controls are approved.
- [ ] DPDP commencement roadmap has accountable owner and dated readiness plan.
- [ ] GST and Income-tax Act 2025/Rules 2026 treatment is approved for each supply.
- [ ] CERT-In applicability, point of contact, logs and incident reporting readiness are confirmed.
- [ ] Customer terms, privacy notice, grievance, refund and content policies are approved.
- [ ] Support and incident escalation are staffed and tested.

### 29.2 Marketplace release gate

- [ ] Listing creator authority and owner/agent terms reviewed.
- [ ] Consumer and intermediary status/controls reviewed.
- [ ] User-generated-content policy, takedown and dispute handling ready.
- [ ] Listing accuracy, fee/price transparency and dark-pattern review passed.
- [ ] Local property/municipal rules and any relevant agent licensing reviewed.
- [ ] RERA scope checked for any sale/purchase function.
- [ ] Privacy and retention for applicant/tenant documents approved.

### 29.3 Payment release gate — hard stop

- [ ] Written PA/PG/merchant/platform classification signed by counsel.
- [ ] RBI PA marketplace-business restriction assessed against Nestora's exact legal entity and activities.
- [ ] Authorized provider and merchant-onboarding model approved.
- [ ] Fund-flow diagram proves who receives, holds and settles every rupee.
- [ ] No unauthorized custody, pooling, escrow, payout, split or beneficiary control.
- [ ] Refund, chargeback, dispute and complaint responsibilities are contractual and operational.
- [ ] GST/ECO/TCS/9(5), TDS/withholding and accounting responsibilities reviewed.
- [ ] Provider security, data-location, audit, incident and exit provisions tested.
- [ ] Unknown outcomes, duplicate capture, reconciliation, refund and bank settlement tests pass.

**No-go:** If Nestora's PA status or marketplace separation is unresolved, do not implement or launch any flow in which Nestora receives or aggregates money for landlords/merchants.

### 29.4 Rental agreement and document release gate

- [ ] Property/party/signing authority checks approved.
- [ ] State-specific stamp, registration, lease term and tenancy rules mapped.
- [ ] Correct legal document class and e-sign method approved.
- [ ] Immutable signed snapshot and electronic evidence pipeline tested.
- [ ] Required local forms/notices and translations approved.
- [ ] Eviction, termination, possession and deposit workflows reviewed by counsel.

### 29.5 Tax/billing release gate

- [ ] Supplier/recipient and tax classification approved for SaaS, rent, commission and other fees.
- [ ] GST registration, invoice, credit note, e-invoice, ECO TCS and 9(5) duties resolved.
- [ ] Income-tax Act 2025/Rules 2026 withholding and reporting logic approved.
- [ ] Tax configuration is effective-dated and reviewed by a qualified professional.
- [ ] Statements and exports reconcile to source records; no tax claim is inferred from UI values.

## 30. Decisions required before legal sign-off

| ID | Decision / question | Owner(s) | Blocks |
|---|---|---|---|
| LEG-DEC-001 | Which legal entity contracts with each user and operates each product surface? | Board/Legal | All contracts and role analysis |
| LEG-DEC-002 | Is Nestora an intermediary for public listing, search, applications, messages and stored documents? | Legal/Product | Marketplace release |
| LEG-DEC-003 | Is Nestora an e-commerce entity/marketplace e-commerce entity for rental transactions? | Legal/Tax | Marketplace disclosures/grievances |
| LEG-DEC-004 | Does Nestora or any group entity perform PA business, PG services, merchant aggregation or payment facilitation? | Legal/Finance | All payment architecture |
| LEG-DEC-005 | How will the RBI prohibition on PA business carrying out marketplace business be satisfied in the actual entity structure? | Board/Legal/Finance | Payment + marketplace GO/NO-GO |
| LEG-DEC-006 | Who is merchant of record and who receives/holds/settles rent, deposits, fees and subscriptions? | Finance/Legal | Fund-flow implementation |
| LEG-DEC-007 | Are landlords/agents merchants onboarded directly by the PA/provider and what KYC evidence is required? | Provider/Legal | Checkout enablement |
| LEG-DEC-008 | What Data Fiduciary/Processor role does each party hold per processing purpose? | Privacy/Legal | DPDP and DPA |
| LEG-DEC-009 | What DPDP provisions/rules are in force on each release date and what transition actions are needed before 13 May 2027? | Legal/Privacy | Privacy program |
| LEG-DEC-010 | Does Nestora process child data or support accounts/applications involving minors? | Product/Legal | Registration/applicant release |
| LEG-DEC-011 | Which IT Act/SPDI requirements remain applicable before DPDP section 44(2) commencement? | Legal/Privacy | Data processing controls |
| LEG-DEC-012 | Which State/local tenancy, rent-control, stamp, registration and municipal laws apply to each property class? | Legal/Operations | Rental agreement workflows |
| LEG-DEC-013 | Which Bihar 2026 registration/stamp amendments affect Nestora agreement execution and rates? | Bihar Counsel/Finance | Bihar launch |
| LEG-DEC-014 | Which agreement types require stamp duty, registration, witnesses, notarization or particular e-sign methods? | Legal | Digital agreements |
| LEG-DEC-015 | What is the evidence-preservation and BSA section 63 process for signed/electronic records? | Legal/Security | Agreement/contract release |
| LEG-DEC-016 | Does any planned product scope facilitate property sale/purchase and trigger RERA agent/project rules? | Legal/Product | Sale feature |
| LEG-DEC-017 | What GST/ECO/TCS/section 9(5) treatment applies to each landlord, platform and provider flow? | CA/Tax/Legal | Invoicing/payment release |
| LEG-DEC-018 | Which withholding duties apply under the Income-tax Act, 2025 and Rules, 2026? | CA/Finance | Payout/vendor/rent features |
| LEG-DEC-019 | What CERT-In directions/reportable incident scope applies to Nestora and critical vendors? | Security/Legal | Production operations |
| LEG-DEC-020 | Which IT Intermediary Rules and 2025/2026 amendments apply to Nestora's specific content services? | Legal/Operations | User-generated content |
| LEG-DEC-021 | What E-Commerce Rules grievance timelines and public disclosures apply to Nestora? | Legal/Support | Marketplace release |
| LEG-DEC-022 | What TRAI TCCCPR sender registration, header, template and consent requirements apply to each SMS stream? | Operations/Legal | OTP/marketing messaging |
| LEG-DEC-023 | Which vendor/data processing locations and cross-border access are approved? | Privacy/Security/Legal | Vendor production approval |
| LEG-DEC-024 | Which employment/workplace laws apply to Nestora staff and outsourced operations in each State? | HR/Legal | Hiring/operations |
| LEG-DEC-025 | What legal retention periods and legal-hold exceptions apply to each source record? | Legal/CA/Privacy | Deletion implementation |
| LEG-DEC-026 | Which customer-facing terms, refund/cancellation policies and liability limitations are approved? | Legal/Product | Public release |
| LEG-DEC-027 | Which marketing, analytics and non-essential communications require opt-in/consent and how are withdrawals synchronized? | Privacy/Marketing/Legal | Analytics/marketing |
| LEG-DEC-028 | What accessibility obligations, implementation standard and supported conformance level apply to each client? | Legal/Product/Engineering | UI release |
| LEG-DEC-029 | Which complaint, regulator notice and law-enforcement channels require named contacts and escalation owners? | Legal/Support/Security | Operations readiness |
| LEG-DEC-030 | What recurring legal change-monitoring, audit and board reporting cadence is required? | Board/Legal | Ongoing governance |

No decision is considered closed because a code path, document template or vendor contract exists. Store the written opinion/approval and implementation evidence.

## 31. Compliance audit and evidence review cadence

Recommended governance cadence; exact frequency must be approved by counsel and management:
- Before each new legal entity, State, payment flow, feature category or customer type is enabled.
- Before each production launch involving personal data, public listing, agreement signing, payment, tax invoice or user-generated content.
- After every material amendment, Gazette notification, regulator direction, vendor/subprocessor change or incident.
- Periodic management review of unresolved obligations, open complaints, rights requests, payment disputes, tax returns, security incidents and retention/deletion exceptions.
- Annual independent review where law, regulator, contract, insurer or risk policy requires it; some regulated roles have more specific audit frequencies.

A review must sample actual production evidence, not only inspect policy documents.

## 32. Relationship to Nestora's canonical technical documents

- PRD.md — actual features, actors and product commitments.
- BUSINESS-RULES.md / STATE-MACHINES.md — business meaning and state transitions.
- AUTHENTICATION.md / AUTHORIZATION.md / ROLE-PERMISSIONS-MATRIX.md — account, identity and access controls.
- SECURITY.md / AUDIT-LOGGING.md / INCIDENT-RUNBOOKS.md — security control, evidence and incident response.
- DATA-LIFECYCLE.md / PRODUCT-ANALYTICS-EVENTS.md / LOCALIZATION-AND-I18N.md — privacy, consent, analytics, retention and notices.
- SEARCH-AND-MARKETPLACE.md — listing, supplier, applicant and content model.
- PAYMENT-INTEGRATION.md / PAYMENT-FLOWS.md / PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md — provider, fund-flow and financial operations.
- FINANCIAL-DOMAIN.md / SAAS-SUBSCRIPTIONS.md / REPORTING-AND-ANALYTICS.md — invoices, taxes, records and reporting.
- FILE-STORAGE.md / NOTIFICATIONS.md / BACKGROUND-JOBS.md — processors, communications and stored evidence.
- API-CONTRACTS.md / DATABASE-SCHEMA.md / DATABASE-CONSTRAINTS.md — technical enforcement.
- IMPLEMENTATION-ROADMAP.md / PRODUCTION-READINESS-CHECKLIST.md — engineering sequence and release evidence.

This checklist identifies legal questions and required evidence. Each owning technical document remains authoritative for its system design; qualified Legal/Tax advisers remain authoritative for final legal and tax interpretation.

## 33. Source register — official and primary materials checked

The following sources were used for issue-spotting as at 30 November 2026. Use the latest consolidated text and amendments before implementation.

| Topic | Instrument / official source | Nestora review point |
|---|---|---|
| Digital personal data | DPDP Act, 2023, India Code/Gazette: https://egazette.gov.in/WriteReadData/2023/248045.pdf | Act text and section 44 transition |
| DPDP commencement | G.S.R. 843(E), 13 November 2025: https://egazette.gov.in/WriteReadData/2025/267647.pdf | Phased dates; 13 May 2027 provisions |
| DPDP Rules | G.S.R. 846(E), 13 November 2025: https://egazette.gov.in/WriteReadData/2025/267650.pdf | Rule commencement and operative text |
| DPDP publication/corrigendum index | MeitY DPDP Rules 2025: https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa | Retrieve current English/Hindi text and corrigenda |
| IT Act, e-sign and intermediary | Information Technology Act, 2000: https://upload.indiacode.nic.in/showfile?actid=AC_CEN_45_76_00001_200021_1517807324077&filename=a2000-21.pdf&type=actfile | Sections 4, 5, 10A, 43A, 79 and schedules |
| SPDI Rules | G.S.R. 313(E), 11 April 2011: https://upload.indiacode.nic.in/showfile?actid=AC_CEN_45_0_00003_2023-22_1763464807080&filename=GSR313E_10511%281%29_0.pdf&type=rule | Transitional privacy/security requirements |
| IT Intermediary Rules | G.S.R. 120(E), 10 February 2026, effective 20 February 2026: https://egazette.gov.in/WriteReadData/2026/269993.pdf; G.S.R. 148(E) corrigendum, 26 February 2026; MeitY consolidated Rules updated 10 February 2026: https://mib.gov.in/sites/default/files/2026-05/it-rules-2021-2.pdf | Rule 3(2)(a)(i): 24-hour acknowledgement/7-day resolution; first proviso: 36-hour resolution for the specified Rule 3(1)(b) subset/exclusions; Rule 3(2)(b): 2-hour individual-content action; Rule 3(1)(d): 3-hour response to qualifying court/Government actual knowledge; Rule 3(1)(g): 180-day preservation; Rule 3A: GAC appeal and compliance |
| IT Rules 2025 amendment | G.S.R. 775(E), 22 October 2025: https://egazette.gov.in/WriteReadData/2025/267089.pdf | Amended Rule 3 process |
| IT Rules 2026 amendment | G.S.R. 120(E), 10 February 2026: https://egazette.gov.in/WriteReadData/2026/269993.pdf | Current amendment text |
| Consumer e-commerce | Consumer Protection (E-Commerce) Rules, 2020: https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules.pdf | Scope, marketplace duties and grievance |
| E-commerce Rules 2020 | G.S.R. 462(E), 23 July 2020: https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf | Original Rule 4 grievance mechanism, 48-hour acknowledgement, one-month redressal, marketplace ticket and seller requirements |
| E-commerce amendment 2021 | G.S.R. 328(E), 17 May 2021: https://consumeraffairs.nic.in/sites/default/files/Consumer%20Protection%20%28E-Commerce%29%20%28Amendment%29%20Rules%2C%202021.pdf | 2021 amendment chain; review consolidated text |
| E-commerce amendment 2026 | G.S.R. 789(E), 9 September 2026: https://egazette.gov.in/WriteReadData/2026/276125.pdf?v=20261117060048 | Commences 1 January 2027; recorded-complaint copy, revised disclosures and mandatory NCH convergence |
| E-commerce amendment announcement | PIB, 10 September 2026: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2308759&lang=2&reg=48 | Department announcement; Gazette controls legal text |
| Dark patterns | CCPA Guidelines, 30 November 2023: https://consumeraffairs.nic.in/sites/default/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%2C%202023.pdf | Deceptive UX and consumer autonomy |
| Payment aggregators and gateways | RBI PA Master Direction, 2025, updated 11 November 2026, paragraphs 4(i)–(j), 10(a)–(b), 10(g)–(h), 13 and 16: https://rbi.org.in/SCRIPTS/BS_ViewMasDirections.aspx?id=12896 | PA versus PG definitions; PA-to-merchant contract; PA marketplace prohibition; PG technology boundary; merchant due diligence and settlement/escrow |
| Payment-system data | RBI Storage of Payment System Data circular, 6 April 2018: https://www.rbi.org.in/scripts/PublicationsView.aspx?Id=20315 | Applicability and India-only storage |
| GST tax invoice | CBIC GST Invoice Rules: https://cbic-gst.gov.in/gst-invoice-rules.html | Supplier invoices, credit/debit notes and time limits |
| GST ECO/TCS FAQs | CBIC Sectoral FAQs: https://cbic-gst.gov.in/hindi/sectoral-faq.html | Section 52 and section 9(5) classification |
| Income tax | Income-tax Act, 2025 as amended by Finance Act 2026: https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf | Current direct-tax sections |
| Income-tax commencement | CBDT press release, 1 April 2026: https://www.incometaxindia.gov.in/documents/d/guest/press-release-income-tax-act-2025-comes-into-force-from-01-april-2026-pdf | Commencement and Rules 2026 |
| Registration | Registration Act, 1908: https://www.indiacode.nic.in/bitstream/123456789/13236/1/the_registration_act%2C_1908.pdf | Lease registration and effect of non-registration |
| Stamp | Indian Stamp Act, 1899: https://upload.indiacode.nic.in/showfile?actid=AC_CEN_2_2_00036_189902_1523339055436&filename=a1899-2.pdf&type=actfile | State amendments and stamp schedule |
| Bihar state registration | Bihar Registration Department — Acts and Rules: https://betastate.bihar.gov.in/registration/DyPageView?PageTitleID=1698 | 2026 Bihar registration/stamp instruments |
| Bihar state Gazette | Bihar e-Gazette: https://egazette.bihar.gov.in/ | Current State amendments and commencement |
| Electronic evidence | Bharatiya Sakshya Adhiniyam, 2023: https://www.indiacode.nic.in/bitstream/123456789/20063/1/aa202347.pdf | Sections 61–63 and certificate/evidence process |
| RERA | Real Estate (Regulation and Development) Act, 2016: https://www.indiacode.nic.in/handle/123456789/2158 | Sale/purchase and real-estate-agent scope |
| CERT-In | Directions dated 28 April 2022: https://cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf | Reporting, point of contact and 180-day logs |
| CERT-In current advisory | Advisory CIAD-2026-0062, 20 November 2026: https://www.cert-in.org.in/s2cMainServlet?VLCODE=CIAD-2026-0062&pageid=PUBVLNOTES02 | Six-hour reporting reiteration and payment-workflow controls |
| Telecom communications | TRAI TCCCPR 2018: https://www.trai.gov.in/tcccpr | UCC, sender registration, templates and consent |
| TRAI sender guidance | Advice to Senders: https://www.trai.gov.in/advice-to-senders | Principal Entity/header/template/consent implementation |

Official-source links may move. If a URL becomes unavailable, search the issuing authority's current Gazette or consolidated legislation page; do not substitute an unofficial article as the legal source.

## 34. Final sign-off record

Before launch, attach:
- signed applicability opinion for each regulated/marketplace/payment role;
- current entity and contract-party chart;
- approved payment/fund-flow diagram;
- DPDP/IT Act transition memo and privacy role/data map;
- State property and agreement matrix;
- tax classification memo for SaaS, rental marketplace, rent collection and vendor payments;
- consumer/intermediary grievance and content-policy approvals;
- CERT-In and incident-reporting applicability decision;
- vendor/subprocessor register and contract approvals;
- evidence that product controls in Sections 6–29 are implemented and tested;
- named legal, tax, security, finance, product and executive approvers;
- effective date, review date and next legal-change-monitoring date.

**No compliance badge or public “legally compliant” claim may be made solely because this checklist is completed.** A qualified reviewer must assess actual operations and evidence, record limitations and approve any permitted public statement.
