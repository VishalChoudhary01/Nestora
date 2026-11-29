# Nestora — Verification Flows and OTP Security Specification

**Status:** Proposed verification implementation contract  
**Product:** Nestora  
**Initial market:** India; international E.164 storage  
**Language:** TypeScript strict  
**Authentication:** Custom server-managed sessions  
**Database:** PostgreSQL · **ORM:** Prisma  
**Delivery:** Provider adapter for SMS/email; durable outbox and worker

> This document defines how Nestora proves control of mobile numbers and email addresses, including OTP lifecycle, delivery ambiguity, retries, resend, lockout, contact changes, recovery, account linking, invitation acceptance, and failure handling. Mobile verification is mandatory for registration. Email is collected, but mandatory email verification before workspace creation remains an explicit product decision. This is a specification, not a claim that a provider or flow is already implemented.

---

# 1. Verification principles

1. **A destination is not verified because it was entered.** Proof requires successful completion of a valid challenge.
2. **A challenge is purpose-bound.** A registration OTP cannot verify a phone change, recover an account, or accept an invitation.
3. **A challenge is destination-bound.** The code issued for one normalized phone/email cannot verify another destination.
4. **A challenge is single-use.** Successful verification consumes it atomically; concurrent submissions cannot both succeed.
5. **A challenge expires.** Server time is authoritative.
6. **A resend is controlled.** It is rate-limited and follows an explicit rotation/supersession policy.
7. **Delivery and verification are separate facts.** SMS provider acceptance is not proof of delivery or proof of user control.
8. **A timeout is ambiguous.** Never infer “not sent” from a network timeout.
9. **Never reveal account existence.** Public send/resend/recovery responses must not disclose whether a destination is registered.
10. **Never store or log raw OTPs.** Use keyed verification hashes and protect any short-lived delivery secret.
11. **Rate limit multiple dimensions.** Per challenge, destination, account, source IP/device risk, and provider/global capacity.
12. **Lock challenges, not entire accounts by default.** Avoid allowing an attacker to permanently lock a victim's account by repeatedly requesting codes.
13. **External calls happen outside database transactions.** Persist intent, commit, then call provider; record the outcome afterward.
14. **All retries are idempotent.** Duplicate client calls, worker retries, and provider callbacks cannot produce multiple successful verifications.
15. **Verification never grants business permissions by itself.** Workspace membership and authorization remain separate.

# 2. Verification use cases and security assurance

| Use case | Proof required | Result |
|---|---|---|
| Registration phone verification | OTP to submitted phone | Marks phone verified and allows account activation under registration policy |
| Email verification | One-time link/token or OTP to email | Marks email verified; required before workspace only if policy approves |
| Phone change | Re-authenticated account + OTP to new phone | Atomically replaces old verified phone after proof |
| Email change | Re-authenticated account + proof to new email | Atomically replaces email after proof |
| Account recovery | Proof through an existing verified channel or approved recovery process | Allows a single-use password-reset action |
| Tenant account linking | Proof of target account/contact plus tenancy/profile claim policy | Links user to correct tenant profile |
| Staff invitation acceptance | Authenticated identity matching invited destination, plus single-use invitation token | Activates organization membership and permitted role |
| Platform admin MFA | Strong second factor / approved privileged authentication | Elevates a platform session; SMS phone verification alone is not sufficient as the only admin MFA factor |

Phone OTP proves control of a phone delivery channel at that time. It does not prove legal identity, property ownership, tenant eligibility, or that the phone number cannot later be transferred/reassigned.

# 3. Challenge data model

The proposed persistence model uses phone_verification_challenges and email_verification_challenges, or a carefully typed shared table if the implementation demonstrates it is safer and simpler.

Minimum phone challenge fields:

| Field | Purpose |
|---|---|
| id | Random/opaque challenge reference |
| user_id | User when known; nullable for pre-account registration if supported |
| destination_e164 | Canonical phone destination |
| purpose | registration, phone_change, account_recovery, tenant_link, etc. |
| code_hash | Keyed hash of challenge ID + purpose + destination + code; nullable for provider-managed verification |
| encrypted_delivery_payload | Optional short-lived encrypted payload if Nestora-generated OTP must be delivered asynchronously |
| provider_reference | Provider-managed challenge/message reference |
| status | created, delivery_pending, sent, delivery_unknown, delivery_failed, verified, expired, locked, superseded |
| attempt_count | Wrong verification attempts |
| send_count | Delivery/resend count |
| expires_at | Hard expiry |
| consumed_at | Successful verification instant |
| superseded_at | Rotation timestamp |
| created_at/updated_at | Audit/operations timestamps |

Email challenges use normalized destination email and one-time link token hash or OTP hash. Do not mix email and phone values in a loosely typed destination field without a validated channel/purpose boundary.

## 3.1 Challenge uniqueness and concurrent sends

Recommended rules:
- Allow at most one currently valid challenge for the same user/destination/purpose, subject to the selected resend policy.
- Use a transaction to create/rotate challenge and supersede the prior challenge.
- Add a partial unique index only after defining which statuses count as active.
- Rate-limit creation independently from verification attempts.
- A resend request with the same idempotency key returns the original dispatch result; it does not create another SMS.
- Distinct resend requests still obey cooldown, hourly and daily limits.

Do not rely on a UUID alone as a secret. The challenge ID is a reference; the OTP/token is the proof.

# 4. OTP generation and secure storage

## 4.1 Generation

If Nestora generates OTP values:
- Use a cryptographically secure random number generator.
- Use fixed-length numeric codes only if the product chooses numeric OTP UX.
- Avoid predictable sequences, timestamps, user IDs, phone suffixes, or ordinary pseudo-random functions.
- Use a uniform generation method that does not introduce modulo bias.
- Bind the code cryptographically to challenge ID, purpose and normalized destination.
- Generate a new code for a rotated challenge; never reuse expired or consumed codes.

**Proposed UX default:** six numeric digits. This is a recommendation, not a finalized security setting. OTP length and expiry must be approved against usability, rate limit and provider capabilities.

## 4.2 Hashing

OTP values have low entropy; a plain unsalted SHA-256 hash can be brute-forced if the database is exposed.

Recommended verifier:
- Compute HMAC-SHA-256 using a dedicated server-side secret/key held in a secrets manager/KMS.
- Include challenge ID, purpose, canonical destination, and OTP in the HMAC input with unambiguous encoding.
- Store only the HMAC result and key version.
- Compare using a constant-time comparison function.
- Rotate HMAC keys with a versioned verification strategy; old key material must remain available only until challenges signed with it expire.
- Never reuse the password-hashing key or session-token key for OTP HMAC.

If a provider-managed challenge is selected, store provider challenge reference and status; do not store a provider OTP.

## 4.3 Secure asynchronous delivery

A worker must send the actual code, but the database must not contain plaintext OTP in ordinary rows, outbox JSON, queue payloads, logs, traces or error reports.

Choose one of these implementation approaches:

**Option A — provider-managed verification**
- Ask the provider to create/send the verification challenge.
- Persist provider challenge reference and internal purpose/destination metadata.
- Verify through the provider's trusted API or callback.
- Provider availability, API contract, expiry and rate limits become explicit integration dependencies.

**Option B — Nestora-generated OTP with encrypted delivery envelope**
- Generate OTP in the application.
- Persist HMAC verifier and challenge state.
- Encrypt the code using envelope encryption with a KMS-managed key.
- Place only ciphertext, challenge ID and delivery metadata in the durable outbox.
- Worker decrypts just-in-time, sends SMS, clears the short-lived delivery payload and never logs plaintext.
- Apply expiry to ciphertext and ensure cleanup after delivery/expiry.
- Restrict KMS decrypt permission to the verification delivery worker.
- Do not use a normal Redis job payload or plaintext outbox field for the OTP.

Never call an SMS provider inside a database transaction. A worker's delivery retry must not generate a new OTP unless a new resend challenge was explicitly created.

**Decision required:** provider-managed verification versus Nestora-generated OTP with encrypted delivery payload. Select only after reviewing the intended SMS provider's verification API, data processing, delivery status and pricing.

# 5. Phone registration verification flow

## 5.1 Registration request

Endpoint: POST /api/v1/auth/register.

Input includes name, required email, required mobile, password, and required consent fields under the accepted policy.

Server behavior:
1. Enforce request size/content type and Zod schema.
2. Normalize mobile to E.164 using supplied country context.
3. Normalize email using the selected policy.
4. Validate password and consent version.
5. Apply IP/device/destination registration rate limits.
6. Check existing verified identity and pending registration reservation.
7. Hash password with Argon2id.
8. In one database transaction create restricted pending user/registration, credential, challenge metadata, and delivery outbox intent.
9. Commit before SMS provider call.
10. Worker dispatches delivery and records sent, delivery_unknown or delivery_failed.
11. Return a generic pending-verification response and opaque challenge reference.

Do not:
- create organization/workspace;
- create owner membership;
- issue a privileged session;
- expose whether the email or phone is already registered;
- include the OTP in the HTTP response;
- call provider while holding the transaction open.

## 5.2 Verify registration phone

Endpoint: POST /api/v1/auth/verify-phone.

Input: challenge reference and OTP, with idempotency/request protection as defined by API contract.

Server behavior:
1. Validate bounded body and rate limits.
2. Load challenge using a safe repository lookup.
3. Lock/atomically claim the challenge or use a conditional update with status, expiry and attempt predicates.
4. Verify purpose is registration and destination matches the pending identity.
5. Check challenge has not expired, been consumed, superseded or locked.
6. Compute HMAC and compare in constant time (or verify using provider API).
7. On incorrect code, increment attempts atomically; lock at configured limit.
8. On success, consume challenge and mark phone verified in one transaction.
9. Activate user only when all required registration verification policy passes.
10. Create a normal session only after account activation; otherwise return a restricted continuation state.
11. Queue welcome/next-step notification using outbox.

Concurrent success attempts:
- Exactly one may consume the challenge.
- A replay returns a safe “already used/invalid challenge” response; it cannot issue a second identity verification.
- If the first request committed successfully but its HTTP response was lost, the retry should return a safe already-verified/result status without performing a second transition.

## 5.3 Registration recovery and duplicate signup

If a user:
- closes browser after registration;
- does not receive SMS;
- returns after challenge expiry;
- retries registration;
- enters a verified existing phone;
- starts two tabs with different challenges;

then the server must resolve the state using pending registration, canonical destination, expiry and idempotency—not create duplicate users.

Safe behavior:
- Resume an eligible pending registration only after the correct proof/credential requirements.
- Expired pending registration may be restarted after reservation cleanup policy.
- Existing verified identity uses login/recovery, not new registration.
- Do not tell an unauthenticated user which existing account owns a phone.
- Preserve consent/audit evidence according to retention policy.

**Decision required:** How long pending registration reserves a phone/email, whether a pending signup can be resumed with a fresh password, and how old pending credentials are cleaned up.

# 6. Delivery state and ambiguous provider outcomes

SMS delivery is a distributed operation; the provider can accept a request while Nestora times out before receiving the response.

| Outcome | Internal state | User behavior | System recovery |
|---|---|---|---|
| Provider definitively accepts | sent (provider accepted) | User may enter code | Wait for verification; delivery receipt may update delivery metadata |
| Provider definitively rejects | delivery_failed | Show safe retry-later message | Retry only under provider error/cooldown policy |
| Network timeout/no reliable response | delivery_unknown | User may still enter the code if received | Query provider status if supported; do not assume not sent |
| Provider delayed | delivery_pending/sent depending on response | User may wait or request status | Bounded provider status polling; do not create new code automatically |
| Delivery receipt says delivered | Delivery metadata delivered | User still must enter code | This does not itself verify identity |
| Delivery receipt says failed | Delivery metadata failed | User can request resend after cooldown | Rotate challenge according to policy |

Important distinction: challenge verification state and message delivery state are related but not identical. If the provider timeout leaves delivery_unknown, the code may nevertheless have arrived. Therefore a valid code submitted for an unexpired delivery_unknown challenge must be eligible for verification.

A provider delivery receipt is evidence about message delivery, not proof that the intended person read it.

# 7. OTP resend, rotation and cooldown

Endpoint: POST /api/v1/auth/resend-phone-otp.

Recommended behavior:
1. Resolve challenge reference and purpose.
2. Apply resend limits by destination, user/pending registration, IP/device and provider.
3. Enforce cooldown and maximum sends for rolling time windows.
4. Create a new challenge with new code (or provider challenge) and new expiry.
5. Supersede previous challenge according to the selected rotation policy.
6. Persist new challenge and encrypted/provider delivery outbox intent in one transaction.
7. Commit and dispatch asynchronously.
8. Return generic acknowledgement plus safe retry-after metadata.

Do not extend the old challenge indefinitely. Do not resend the same OTP unless the provider's managed verification flow explicitly requires this and the security policy approves it.

### Rotation policy options

- **Immediate supersession (recommended default):** prior code becomes invalid when a new challenge is created. This avoids multiple simultaneously valid OTPs but a failed delivery may force another wait/resend.
- **Supersede after provider acceptance:** the prior code remains valid until the new delivery is accepted. This improves usability but allows multiple live codes briefly and needs clear race handling.

Choose one policy and test it under concurrent resend/verify requests.

### User-facing response

Use neutral language such as:
- “If this number can receive a verification code, a new code has been requested.”
- “Please wait before requesting another code.”
- “We could not confirm message delivery. You may still try the latest code if it arrived, or request another code after the cooldown.”

Do not reveal whether the number belongs to an existing account.

# 8. OTP failure, lockout and abuse controls

## 8.1 Wrong OTP

- Increment attempt_count atomically.
- Do not reveal how many digits/positions matched.
- Lock the challenge after the configured attempt threshold.
- Persist a safe failure code and timestamp.
- A new challenge may be requested only after cooldown/rate limit permits.
- Do not reset destination-level send/attempt abuse counters by creating a new challenge.

## 8.2 Rate-limit dimensions

Apply independent controls to:
- challenge ID;
- normalized destination (phone/email);
- pending registration/user;
- authenticated user;
- source IP/network;
- device/session risk signal where collected lawfully;
- provider account/global send capacity;
- purpose (registration, recovery, phone change, etc.).

Rate-limit both send and verify endpoints. Use a distributed/shared limiter for multi-instance deployment; process-local counters are not sufficient.

## 8.3 Progressive response

- First violations: short cooldown.
- Repeated violations: longer cooldown and risk review.
- High-confidence automation/abuse: block that destination/source temporarily and alert.
- Do not permanently lock an account solely because an unauthenticated attacker repeatedly requests OTPs for it.
- Avoid sending repeated OTPs to a victim to harass them (SMS bombing).
- Public error responses remain non-enumerating.

Exact windows, thresholds, escalation and retention require security-owner approval.

# 9. Email verification flow

Email is a required registration field, but mandatory verification before workspace creation is undecided.

If enabled:
1. Create challenge after email normalization.
2. Generate a high-entropy random one-time token (recommended for email link) or a numeric OTP if product UX requires.
3. Persist only token HMAC/hash, purpose, destination, expiry and state.
4. Deliver through email outbox.
5. Link endpoint validates token, purpose, destination, expiry and unused state.
6. Consume token and set email_verified_at atomically.
7. Redirect to a safe, allow-listed application URL; never accept arbitrary open redirect.
8. Repeated click returns safe already-verified/invalid status without repeating side effects.

For link-based verification:
- token must be high entropy and single-use;
- do not put PII in URL;
- set no-referrer policy on verification page;
- prevent third-party analytics/scripts from capturing token;
- use a non-consuming GET/confirmation page and explicit POST consume step where feasible so link preview/security scanners do not accidentally consume it;
- never trust a query parameter alone to change account email.

Resend follows cooldown and destination rate limits. Changing email is a separate email_change purpose and cannot reuse a registration token.

# 10. Phone-number change flow

Endpoint family: /auth/phone/change and /auth/phone/change/confirm.

Start:
1. Require authenticated active account.
2. Require CSRF protection and recent password re-authentication/step-up according to risk policy.
3. Normalize new phone to E.164.
4. Check account and destination rate limits.
5. Check destination availability under uniqueness/reservation policy.
6. Create phone_change challenge bound to current user and new destination.
7. Persist delivery outbox and commit.
8. Keep current phone verified and usable.

Confirm:
1. Authenticate same user/session and validate challenge.
2. Verify challenge purpose is phone_change and it is bound to that user/new destination.
3. Re-check destination uniqueness inside the transaction.
4. Consume challenge and replace phone_e164/phone_verified_at atomically.
5. Write audit event and security notification event.
6. Rotate/revoke sessions according to security policy.

Failure:
- Invalid/expired/locked code: current phone remains unchanged.
- New number belongs to another verified identity: deny without exposing account details.
- Provider timeout: challenge remains delivery_unknown; current number remains unchanged.
- Duplicate confirmation: no second change.
- Concurrent changes to two new numbers: use account version/lock; only one accepted request can complete.
- Notification to old contact is recommended but must avoid disclosing sensitive information.

# 11. Email change flow

Proposed endpoints: /auth/email/change and /auth/email/change/confirm (add to API-ROUTES.md only after product approval).

- Require authenticated session and step-up for sensitive accounts.
- Normalize requested email.
- Create email_change challenge bound to current account and new destination.
- Keep old email active until new address proof succeeds.
- Confirm atomically after checking uniqueness again.
- Set email_verified_at only after successful proof.
- Invalidate outstanding email verification/recovery challenges to old/new destinations as policy requires.
- Notify old verified email and verified phone where appropriate.
- Revoke/rotate sessions if risk policy requires.
- An unverified new email must not become a recovery channel.

# 12. Password recovery verification

Forgot password route: POST /auth/password/forgot. Reset route: POST /auth/password/reset.

Start:
1. Accept email or phone identifier under the login/recovery policy.
2. Return the same public acknowledgement regardless of account existence/status.
3. Rate-limit by destination, user, IP/device and global provider capacity.
4. For eligible account, send recovery only to an already verified channel.
5. Create a separate account_recovery challenge or reset token; never reuse registration OTP.
6. Persist token/challenge verifier hash and expiry; send through durable outbox.

Complete:
1. Validate token/challenge and purpose.
2. Lock/consume once.
3. Validate new password and compute Argon2id hash.
4. In one transaction update credential, consume recovery proof, revoke sessions, record security audit.
5. Queue a security notification.
6. Require fresh login; do not automatically issue an ordinary session.

If phone/email is lost:
- Do not send a reset code to a newly supplied, unverified destination.
- Use remaining verified channel or approved manual recovery process.
- Support Agent cannot change contact/password merely on a phone call or ticket request.
- Manual recovery needs identity evidence, independent reviewer/approval, cooling-off and notification policy approved by security.
- Preserve actor/audit attribution.

# 13. Tenant profile linking and invitation acceptance

These flows use distinct purpose tokens and must not reuse a generic registration OTP.

## 13.1 Tenant profile linking

- Owner/staff creates tenant profile or sends tenant claim invitation.
- The invitation is bound to organization, tenant profile and intended verified destination.
- User authenticates or registers with required phone verification.
- User proves control of the destination.
- Server checks tenant identity/link policy and uniqueness.
- In a transaction, link user to the tenant profile, consume invitation, write audit and outbox.
- If profile is already linked to a different user, reject and route to reviewed identity resolution.
- Matching names are not sufficient.
- Tenant access is still limited by tenancy relationship and resource state.

## 13.2 Staff invitation acceptance

- Invitation has high-entropy random token; store only hash.
- Token is bound to organization, intended destination, intended role, inviter and expiry.
- Accepting identity must match intended email/phone verification policy.
- Verify inviter still had permission to invite and grant the role at acceptance time.
- In a transaction activate membership/role assignment, consume token and write audit/outbox.
- Revoked, expired, superseded or already-used tokens cannot be accepted.
- Resend rotates the token and invalidates the previous one.
- The invitation token does not become a session token.

# 14. Provider integration and delivery adapters

The authentication domain should depend on a provider-neutral interface.

Conceptual TypeScript port:

~~~ts
type VerificationChannel = "sms" | "email";

type DeliveryResult =
  | { kind: "accepted"; providerReference: string }
  | { kind: "rejected"; safeCode: string }
  | { kind: "unknown"; safeCode: string };

interface VerificationDeliveryPort {
  send(input: {
    challengeId: string;
    channel: VerificationChannel;
    destination: string;
    templateKey: string;
    encryptedPayloadReference?: string;
    providerChallengeReference?: string;
  }): Promise<DeliveryResult>;
}

interface VerificationProviderPort {
  verify?(input: {
    providerChallengeReference: string;
    code: string;
  }): Promise<{ verified: boolean; safeCode?: string }>;
  getDeliveryStatus?(input: {
    providerReference: string;
  }): Promise<"accepted" | "delivered" | "failed" | "unknown">;
}
~~~

This is an illustrative port, not a final provider contract.

Adapter rules:
- Keep provider SDK and status names inside infrastructure.
- Domain/application layer uses stable result types.
- Do not store provider credentials in database rows.
- Store secrets in a secrets manager; separate test and production credentials.
- Set timeouts and bounded retries; respect provider retry-after/rate limits.
- Idempotency support varies by provider; maintain internal delivery ID and prevent duplicate dispatch.
- A provider accepted response is not a verified user identity.
- Verify webhooks/callbacks from providers if they are part of the delivery status model.
- Monitor provider error categories and delivery latency.
- Have an operator runbook for provider outage and credential rotation.

# 15. Outbox, worker and retry behavior

Challenge creation and delivery intent must be committed atomically.

Recommended lifecycle:
1. Transaction creates challenge verifier + delivery intent/outbox.
2. Commit.
3. Dispatcher claims event using a lease/lock.
4. Worker loads challenge and checks it is still active/unexpired.
5. Worker decrypts delivery payload only if needed.
6. Worker calls SMS/email provider outside transaction.
7. Worker persists delivery result with conditional update.
8. Worker erases encrypted delivery payload after successful dispatch or expiry.
9. Transient error uses bounded exponential backoff with jitter.
10. Permanent destination/template/provider rejection becomes terminal delivery failure.
11. Worker crash/lease expiry allows safe reclaim.
12. Duplicate event is idempotent and cannot send indefinitely.

Before every send retry, re-check:
- challenge still active and not superseded/expired/consumed;
- resend count/rate limit still permits;
- delivery intent is not already accepted/sent;
- encrypted payload has not expired;
- provider idempotency/deduplication policy.

A delayed old delivery job must not send a superseded OTP.

# 16. Error contract and user-facing states

Use stable error codes, not provider raw errors.

| Condition | Suggested code | Public behavior |
|---|---|---|
| Invalid phone | INVALID_PHONE | Explain format and country selection |
| Missing mobile | MOBILE_REQUIRED | Field validation error |
| Invalid code | VERIFICATION_CODE_INVALID | Generic code error; do not reveal match detail |
| Expired challenge | VERIFICATION_CODE_EXPIRED | Offer controlled resend |
| Locked challenge | VERIFICATION_ATTEMPTS_EXCEEDED | Explain cooldown/retry-later |
| Superseded challenge | VERIFICATION_CHALLENGE_REPLACED | Ask user to use latest code |
| Delivery uncertain | VERIFICATION_DELIVERY_UNKNOWN | Safe retry/status guidance; latest code may still be valid |
| Provider unavailable | VERIFICATION_PROVIDER_UNAVAILABLE | Retry later; no account-existence disclosure |
| Rate-limited | RATE_LIMITED | Provide safe retry-after |
| Already verified | VERIFICATION_ALREADY_COMPLETE | Safe idempotent completion response |
| Destination conflict | VERIFICATION_UNAVAILABLE | Generic message; no account details |
| Session expired | SESSION_EXPIRED | Ask for fresh authentication |

Do not include OTP, full phone/email, provider response body, secret key, SQL message, or stack trace in the public error.

# 17. Required persistence and cleanup

Minimum durable records:
- user verification timestamps/status;
- phone/email challenge metadata and state;
- OTP hash/key version or provider challenge reference;
- challenge attempt/send counters;
- challenge expiry/consumed/superseded timestamps;
- delivery outbox/job references and safe result;
- account recovery token hash/state;
- audit/security events for verification success, contact change, recovery and suspicious activity.

Cleanup:
- Expired challenge verifier rows may be deleted/anonymized only after rate-limit, audit and fraud investigation retention needs are satisfied.
- Encrypted OTP delivery payload must be deleted promptly after send or expiry.
- Never delete a pending delivery job if doing so would lose an unresolved provider outcome; mark terminal/expired with audit.
- Do not retain raw OTP, email token, recovery token or invitation token after the flow.
- Apply DATA-LIFECYCLE.md when created; do not invent legal retention periods.

# 18. Verification failure and edge-case matrix

| Scenario | Required behavior |
|---|---|
| SMS provider accepts but no handset delivery | Challenge stays unverified; allow controlled retry after policy |
| Provider request times out but SMS actually sends | Mark delivery_unknown; valid code remains verifiable while challenge is active |
| Worker crashes after SMS send but before saving result | Retry safely using internal delivery identity/provider idempotency; tolerate duplicate SMS but one challenge verifier |
| Delayed job tries to send superseded code | Worker rechecks challenge; skip delivery |
| User enters old code after resend | Reject if old challenge was superseded |
| User enters latest code while delivery_unknown | Accept if challenge is unexpired and otherwise valid |
| User submits valid OTP twice concurrently | One transaction consumes; other receives safe already-used result |
| Wrong OTP attempts happen concurrently | Atomic counter prevents exceeding configured attempt limit |
| Attacker repeatedly requests OTP for victim | Destination/IP/device limits and progressive cooldown; do not permanently lock account |
| OTP send endpoint is flooded from many IPs | Destination and global provider limits still protect delivery capacity |
| User changes phone while old number remains verified | Keep old number until new proof succeeds |
| New phone belongs to another active account | Reject atomically and do not disclose account details |
| Phone is recycled by carrier later | Apply account recovery/phone change policy; phone possession is not permanent legal identity |
| Email link is opened by security scanner | Use non-consuming GET/confirmation page and explicit POST consume step where feasible |
| Email token is opened twice | One consumption only; second is safe already-used/invalid |
| User loses verified phone and email | Manual recovery requires separate reviewed process; no unverified destination takeover |
| Account is suspended during verification | Recheck account state in transaction; no activation/session |
| Challenge expires during request processing | Compare expiry using DB/server time inside final atomic update |
| Duplicate provider callback arrives | Deduplicate by provider event ID; no duplicate state mutation |
| Provider callback is forged | Validate signature/authentication; no mutation |
| Provider reports delivery failed after code verified | Verification remains successful; delivery metadata cannot undo proof |
| Email verification is optional | Unverified email cannot be treated as proof or recovery channel |
| Account merge is requested | Separate proof/review; do not auto-merge |
| Tenant invitation sent to wrong contact | Revoke/expire; do not link without recipient proof |
| Invitation is revoked while acceptance races | Transaction checks current invitation state; only one transition wins |

# 19. Verification monitoring and alerts

Metrics:
- challenge creation rate by purpose/channel;
- send accepted, failed, unknown and delivery latency;
- verify success/failure/expiry/lock rates;
- resend and cooldown counts;
- OTP provider response categories;
- recovery start/completion;
- phone/email change completion;
- duplicate identity conflicts;
- worker queue age/retries/dead letters.

Alerts:
- abnormal send volume for one destination prefix or account cohort;
- elevated delivery_unknown rate;
- sudden verification failure spike;
- repeated attempts against one challenge;
- SMS provider outage/latency;
- email provider bounce/rejection spike;
- old delivery jobs attempting superseded challenges;
- verification payload cleanup failure;
- recovery/contact-change anomaly.

Use privacy-preserving labels; never use full phone/email, challenge code, or token as metric labels.

# 20. Required test matrix

## Unit tests
- phone normalization and country context;
- email normalization;
- OTP generation uniformity properties (not exact random output);
- HMAC binding to challenge/purpose/destination;
- expiry and state guard;
- rate-limit decision;
- provider result mapping;
- safe public error mapping.

## PostgreSQL integration tests
- unique verified identity under concurrent registration;
- pending registration reservation behavior;
- one active challenge under selected policy;
- conditional consume is single-use;
- concurrent wrong attempts respect maximum;
- resend supersedes prior challenge transactionally;
- phone/email update is atomic with uniqueness;
- password reset token single-use under concurrency;
- account suspension concurrent with verification prevents activation.

## Provider/worker fault tests
- accepted, rejected, delayed and timeout delivery;
- provider timeout followed by successful code verification;
- worker crash after provider send but before DB update;
- duplicate delivery job;
- superseded challenge delivery job;
- encrypted payload decrypt/expiry/cleanup;
- provider webhook invalid signature/duplicate callback;
- provider outage and bounded retry/dead letter.

## End-to-end tests
1. Register with required mobile → receive OTP through test adapter → verify → account active → create workspace.
2. Register without mobile → validation error.
3. Submit invalid/expired/used OTP → cannot activate.
4. Resend → old code rejected; latest challenge works.
5. Provider timeout where message still arrives → latest code still verifies.
6. Duplicate registration → no second active identity.
7. Change phone → old number remains until new proof; successful confirmation rotates sessions.
8. Forgot password → generic response → verified recovery channel → reset → old sessions revoked.
9. Email unverified → cannot be used as a recovery proof.
10. Tenant claim invitation → verified account link → tenant sees only own tenancy.
11. Staff invitation → recipient verification → membership activated once.
12. Suspended account during verification → no session/workspace activation.

# 21. Decisions required before implementation

| ID | Decision | Recommended direction | Blocks |
|---|---|---|---|
| VER-DEC-001 | OTP length | Six numeric digits if numeric UX is selected | UI/provider |
| VER-DEC-002 | OTP expiry | Short-lived; choose exact TTL after provider/security review | Challenge |
| VER-DEC-003 | Maximum attempts per challenge | Small bounded number with lockout | Verify |
| VER-DEC-004 | Resend cooldown and rolling send caps | Multi-window destination/account/IP controls | Resend |
| VER-DEC-005 | SMS provider | Select based on India delivery, templates, DLT, API and reliability requirements | Delivery adapter |
| VER-DEC-006 | Provider-managed vs Nestora-generated OTP | Prefer provider-managed if suitable; otherwise encrypted delivery envelope | Secret handling |
| VER-DEC-007 | Supersession timing | Immediate supersession is simpler; accept usability trade-off | Resend |
| VER-DEC-008 | Pending registration expiry/reservation | Define TTL and safe resume policy | Identity uniqueness |
| VER-DEC-009 | Is email verification mandatory? | Decide whether workspace creation requires verified email | Registration activation |
| VER-DEC-010 | Email link vs email OTP | High-entropy one-time link is a strong default | Email verification |
| VER-DEC-011 | Login identifier | Email or verified phone; confirm UX | Login |
| VER-DEC-012 | Lost-phone recovery | Existing verified email or independently reviewed recovery | Account recovery |
| VER-DEC-013 | Notify old contact on change | Recommended for account security | Contact changes |
| VER-DEC-014 | MFA method for Platform Super Admin/Admin | Prefer authenticator/WebAuthn; SMS alone is insufficient | Platform admin |
| VER-DEC-015 | Session lifetime/concurrency policy | Set absolute + idle timeouts and device cap | Session |
| VER-DEC-016 | Account closure and verification-record retention | Align with data lifecycle/legal review | Closure |

These are not all required to start M0. They must be decided before the corresponding verification/security workflow is launched.

# 22. Implementation acceptance checklist

A verification flow is ready only when:
- Purpose and destination are cryptographically bound.
- Mobile registration is required and phone verification mandatory.
- Challenge secret is never stored/logged in plaintext.
- Delivery intent is durable and secret-safe.
- Provider timeout is represented as unknown, not false failure.
- Challenge expiry, attempts and consume are checked atomically.
- Resend cooldown, supersession and abuse limits are shared across app instances.
- Contact changes retain old verified identity until new proof succeeds.
- Account recovery uses an already verified channel or approved recovery process.
- Email verification requirements are not silently assumed.
- Session and authorization changes take effect promptly.
- Audit events are privacy-safe.
- PostgreSQL concurrency, provider fault and end-to-end tests pass.
- Typecheck, lint, unit, integration and build checks pass.

# 23. Related documents

- [Canonical Product Requirements](PRD.md)
- [Authentication and Account Security](AUTHENTICATION.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [API Route Inventory](API-ROUTES.md)
- [API Business Logic](API-BUSINESS-LOGIC.md)
- [Role and Permissions Matrix](ROLE-PERMISSIONS-MATRIX.md)
- [Authorization Model](AUTHORIZATION.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Security](SECURITY.md)
- [Data Lifecycle](DATA-LIFECYCLE.md, when authored)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
