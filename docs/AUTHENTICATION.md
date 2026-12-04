# Nestora — Authentication and Account Security Specification

**Status:** Canonical authentication design target; product decisions remain marked  
**Product:** Nestora  
**API:** Versioned under /api/v1  
**Language:** TypeScript strict  
**Web:** Next.js App Router  
**Database:** PostgreSQL · **ORM:** Prisma  
**Authentication:** Custom server-managed sessions  
**Password hashing:** Argon2id  
**Runtime validation:** Zod  
**Initial market:** India; phone input defaults to +91 but stores E.164

> This document specifies how a person registers, proves control of contact channels, authenticates, maintains sessions, changes credentials, recovers an account, and closes an account. It is the intended security contract, not a claim that authentication is implemented. Detailed challenge delivery and edge-case sequences are in VERIFICATION-FLOWS.md.

---

# 1. Purpose and security objectives

Authentication answers **who is making this request**. It does not decide what that person may do. Authorization is separately defined in AUTHORIZATION.md and ROLE-PERMISSIONS-MATRIX.md.

Nestora authentication must:
1. Require a mobile number during registration.
2. Verify the mobile number with a purpose-bound, single-use OTP before enabling workspace creation or privileged owner actions.
3. Keep user identity separate from organization membership and tenant profiles.
4. Protect passwords, reset tokens, verification codes, and session secrets.
5. Prevent account enumeration, credential stuffing, OTP abuse, session fixation, and session theft.
6. Support secure contact changes and account recovery.
7. Allow users to inspect and revoke their own sessions.
8. Re-check user, session, membership, and platform-grant status server-side.
9. Preserve account/financial history when access is suspended or an account is closed.
10. Provide a future-compatible authentication API for the later mobile app without changing domain identity.

# 2. Identity and registration contract

## 2.1 Required registration fields

Initial registration input:

| Field | Requirement | Notes |
|---|---|---|
| Full name | Required | Trimmed, bounded length; not used as an identity proof |
| Email | Required | Normalize and reserve/uniquely identify according to email policy |
| Mobile number | **Required** | International phone input; India (+91) may be the UI default |
| Password | Required | Validated against documented password policy |
| Terms/privacy acceptance | Required where applicable | Store accepted document/version and timestamp; never infer consent from account creation |

Mobile number must never be optional in the registration DTO or database account model.

### Phone normalization

- Use a maintained phone-number parsing library and country selection, not a hand-written regex for all countries.
- Parse input with an explicit country context; a country code must not be guessed from an ambiguous local number.
- Persist canonical E.164 text, such as \`+919876543210\`.
- Never store phone numbers as numeric types.
- Store a display form separately only if needed; canonical value is used for uniqueness, delivery and identity lookup.
- The UI may default to India (+91), but the schema supports valid international numbers unless a separate country policy is approved.
- Reject invalid, impossible, unsupported, or overlong values before creating a challenge.

### Email normalization

- Trim surrounding whitespace.
- Normalize domain casing and apply one documented case-insensitive comparison policy.
- Do not remove dots or plus-tags globally; those transformations are provider-specific.
- Keep the original/display form only if needed; use a canonical comparison value for identity constraints.
- Email is required at registration, but **whether email verification is mandatory before workspace creation remains a product decision**. Phone verification is mandatory.

## 2.2 Registration is not workspace creation

Registration and workspace creation are separate commands.

1. A public visitor submits registration details.
2. The server validates and normalizes them.
3. A restricted pending account/registration record and phone challenge are created.
4. The phone challenge is delivered.
5. The user proves control by submitting a valid OTP.
6. The phone is marked verified and the account becomes eligible for activation.
7. Email verification is completed if the accepted policy requires it.
8. Only then can the user create an owner workspace.
9. Workspace creation creates the organization, active membership, primary-owner relationship, and audit record atomically.

A pending or unverified account:
- cannot create an organization;
- cannot invite staff;
- cannot publish listings;
- cannot create tenancies or financial records;
- cannot access another user's private resources;
- may only access the narrowly scoped verification/resend/recovery flows and safe registration status.

## 2.3 Duplicate identity handling

- A verified canonical phone number must not be attached to two active users.
- A normalized email must not be silently duplicated under the chosen identity policy.
- Registration must perform uniqueness checks within a transaction and rely on database unique constraints for races.
- A duplicate response must not reveal whether a phone/email belongs to an account.
- Do not automatically merge accounts based on matching name, address, unverified phone, or unverified email.
- Use an explicit pending-registration/reservation strategy for unverified contacts; define reservation expiry and retry behavior.
- If a pending registration is resumed, verify the claimant and rotate/reissue challenges under rate limits.
- An existing verified account uses login or account recovery; it must not create a second user.

**Schema alignment:** DATABASE-SCHEMA.md currently describes users with required email and phone fields plus pending-verification status. Confirm whether pending registration is stored directly in users or in a separate pending_registrations table before migration. The final unique constraints must allow the approved pending-registration behavior without allowing duplicate verified identities.

# 3. Verification requirements

## 3.1 Mandatory mobile verification

Mobile verification is mandatory for:
- completing registration and activating an account;
- creating an organization/workspace;
- changing the verified mobile number;
- any recovery workflow that relies on phone ownership.

A phone becomes verified only after a successful challenge verification. Sending an SMS, opening a verification page, or receiving a delivery provider acknowledgement does not prove control.

## 3.2 Email verification

Email is required as a registration field. The product owner must decide whether email verification is mandatory at initial release.

Until decided:
- store email verification state separately from phone verification state;
- do not treat an unverified email as proof of identity;
- do not use an unverified email as the sole recovery channel;
- avoid granting actions whose policy requires a verified email;
- allow a later verification workflow without changing the user identity model.

## 3.3 Verification purpose binding

Every challenge has a purpose, destination, expiry, attempt count, delivery state, and consumption/supersession state.

Supported purposes may include:
- registration_phone;
- phone_change;
- email_verification;
- email_change;
- account_recovery;
- tenant_account_link;
- invitation_acceptance.

A code issued for one purpose cannot satisfy another purpose. A code issued to one destination cannot verify a different destination.

The challenge state machine and provider-delivery edge cases are specified in VERIFICATION-FLOWS.md.

# 4. Password policy and storage

## 4.1 Password requirements

- Use a clear minimum length and a reasonable maximum that does not truncate passwords.
- Permit passphrases and password-manager-generated passwords.
- Do not force arbitrary periodic password rotation unless compromise or policy requires it.
- Reject known-compromised/common passwords when a suitable breach-check method is available without sending plaintext passwords to third parties.
- Never silently trim or transform a password.
- Do not require arbitrary mixtures of uppercase, lowercase, symbols and numbers if length and breached-password controls provide better security/usability.
- Enforce rate limits on login and reset attempts.
- The exact minimum/maximum lengths and breached-password source are product/security decisions to finalize before implementation.

## 4.2 Password hashing

- Use Argon2id through a maintained, audited implementation.
- Store the encoded Argon2id hash and parameters; never store plaintext or reversible password encryption.
- Select memory, iterations, parallelism and salt settings through a documented production benchmark on deployment hardware.
- Use unique salts from the library.
- Rehash on successful login when stored parameters are below the current policy.
- Do not build a custom password-hashing algorithm.
- Never log request bodies containing credentials.

## 4.3 Password change

Password change requires:
- an authenticated active session;
- current password verification or approved step-up/recovery path;
- new password policy validation;
- rate limiting and CSRF protection;
- a transaction that updates the credential and records password_changed_at;
- revocation of other sessions (recommended default: revoke all other sessions and rotate the current session);
- audit/security event and user notification.

A password change must not alter the verified mobile or email.

# 5. Login and authentication behavior

## 5.1 Login identifier

Proposed login experience: allow the user to sign in using normalized email or verified mobile number plus password. The identifier lookup and normalization rules must be deterministic.

**Decision required:** Confirm email-or-phone login versus email-only login. If phone login is enabled, an unverified phone must not authenticate as a verified identity.

## 5.2 Login flow

1. Validate request size/content type and Zod schema.
2. Normalize identifier according to whether it is email or phone.
3. Apply rate limits and credential-stuffing defenses before expensive password verification.
4. Fetch account and credential through a repository; use generic public errors.
5. Verify Argon2id password using a timing-conscious flow.
6. Check user account state and required verification state.
7. Reject suspended, closed, pending, or otherwise ineligible accounts with safe messages.
8. Create a new opaque random session token.
9. Store only the token hash (or keyed hash) and session metadata.
10. Set the session cookie with the approved security attributes.
11. Record last_authenticated_at and safe security event.
12. Return a minimal identity/session DTO—never return the raw session token in JSON.

Successful password validation alone is not sufficient if the account is pending phone verification or suspended.

## 5.3 Generic failures and enumeration resistance

Public login, registration, forgot-password, and resend responses must not reveal:
- whether an email exists;
- whether a phone belongs to a registered user;
- whether a password was correct for a specific account;
- whether a recovery channel is available.

Use stable public messages and request IDs. Internally, log safe outcome codes without passwords, OTPs, full private payloads, or unnecessary PII.

Timing should not make account existence trivially distinguishable. Where practical, use comparable password-hash work for unknown identifiers and known accounts.

# 6. Server-managed session design

## 6.1 Session token

- Generate at least 256 bits of cryptographically secure random entropy.
- Encode as an opaque URL-safe token.
- Store only a hash/keyed hash in PostgreSQL.
- Never put a session token in localStorage, sessionStorage, URL query, page HTML, analytics, or application logs.
- The browser cookie contains the opaque token; the server hashes and looks it up on each authenticated request or through a safe cache with reliable revocation semantics.
- A session ID exposed to the UI is not an authentication secret.

## 6.2 Cookie attributes

Production cookie should use:
- \`HttpOnly\`;
- \`Secure\`;
- host-only scope (no Domain attribute);
- \`Path=/\`;
- an explicit SameSite policy (Lax is the proposed browser default; stricter policy may be used if the product flow supports it);
- Max-Age/Expires aligned to server session expiry;
- a \`__Host-\` cookie name where deployment requirements support it.

Local development may require a non-Secure development cookie. Never weaken production cookie policy to make local HTTP work.

## 6.3 Session validity

Every protected request must check:
- token hash matches a session record;
- session is not revoked;
- absolute expiry has not passed;
- user is active and not suspended/closed;
- any required account verification remains valid;
- security policy has not invalidated the session.

Idle timeout and absolute lifetime are separate concepts. If idle timeout is enabled, update last_used_at with bounded write frequency; do not write on every request if it creates excessive database load.

**Decision required:** Absolute session lifetime, idle timeout, remember-me behavior, maximum concurrent sessions, and device/session cleanup period.

## 6.4 Session rotation

Rotate session identifiers at security boundaries:
- successful login;
- privilege elevation or platform-admin step-up;
- password reset;
- password change;
- verified phone/email change when policy treats it as sensitive;
- account recovery;
- suspicious-session remediation.

A prior token must stop working after rotation. Rotation must avoid a window where both old and new tokens remain valid beyond a deliberately short overlap policy, if any.

## 6.5 Session revocation

Revoke:
- current session on logout;
- all sessions on logout-all;
- other sessions after password reset/change (recommended);
- sessions after account suspension/closure;
- compromised or suspicious sessions;
- relevant sessions after platform grant revocation/elevation per security policy.

Organization role changes do not necessarily require logging out the user, because permissions are resolved server-side. Revocation of membership/assignment/grant must take effect promptly and cannot depend only on a long-lived role claim in a token.

## 6.6 Session listing

The user may see:
- session/device label (best-effort, derived from user-agent);
- approximate last active time;
- created time;
- current-session marker;
- optional coarse location only if privacy policy supports it.

Never expose token hashes, IP addresses by default, provider secrets, or internal risk signals. Users can revoke a session belonging to themselves only.

# 7. CSRF, CORS and browser security

Because Nestora uses cookie-based authentication:
- Use CSRF defenses on state-changing authenticated routes.
- Validate Origin against an explicit allow-list for browser mutations.
- Use a synchronizer token or well-designed double-submit token where needed; do not rely on SameSite alone.
- Reject unsafe content types and unexpected cross-origin credentialed requests.
- Configure CORS only for known application origins; never combine wildcard origin with credentials.
- GET/HEAD must not mutate state.
- Logout, password change, phone change, role-sensitive actions, and all financial mutations require CSRF protection.
- Webhook routes use provider signature verification, not browser CSRF tokens.
- Use secure headers, no-store/no-cache for auth responses, and avoid caching private session data at CDN.

The exact CSRF token transport and frontend integration must be specified in FRONTEND-ARCHITECTURE.md/API-CONTRACTS.md.

# 8. Phone-number change workflow

The verified mobile number remains unchanged until the new number is successfully verified.

1. Require active authenticated session.
2. Require recent password re-authentication or step-up when risk policy demands it.
3. Normalize requested new phone to E.164.
4. Check uniqueness/reservation policy without disclosing another account.
5. Create a phone_change challenge bound to the new phone and user.
6. Deliver OTP through the verification provider.
7. Verify challenge; lock/consume it atomically.
8. In one transaction re-check uniqueness, update phone_e164 and phone_verified_at, consume challenge, audit event and revoke/rotate sessions as policy requires.
9. Notify old and new verified channels where safe and supported.
10. If verification fails/expires, retain old verified phone; no partial change.

A new phone cannot be assigned to two active accounts. Account merge is a separate process. A failed change must not invalidate the old verified number.

# 9. Email change workflow

- Require active session and step-up for sensitive account.
- Normalize new email and check uniqueness.
- Create purpose-bound email_change challenge.
- Do not replace current email until new address is verified.
- If email verification is not required for general account use, the new email may still remain pending until verified for login/recovery use.
- Transactionally update email and verification timestamp after proof of control.
- Notify old/new channels under the privacy-safe policy.
- Revoke or rotate sessions if policy requires.
- Never infer control from clicking a link after it has expired, been consumed, or superseded.

# 10. Password reset and account recovery

## 10.1 Forgot-password request

- Public endpoint accepts a normalized identifier.
- Always return a generic acknowledgement.
- Rate-limit by normalized identifier, account, source IP/device and global provider capacity.
- For an eligible account, create a high-entropy, single-use reset token or purpose-bound recovery challenge.
- Store only token hash/provider reference.
- Deliver recovery link/code through an already verified channel only.
- Do not use a newly supplied, unverified contact as the recovery destination.
- Do not reveal account status or whether delivery occurred.

## 10.2 Complete reset

1. Validate reset token format and bounded request.
2. Look up hash and lock the reset record.
3. Check token is valid, unexpired, unused and bound to the intended account/purpose.
4. Validate new password and compute Argon2id hash.
5. In one transaction consume the reset token, update credential and password_changed_at, revoke active sessions (including current if any), and write audit/security event.
6. Send security notification through outbox.
7. Require a fresh login; do not automatically create a long-lived authenticated session from a reset link.

A reset token is single-use even under concurrent requests. A reset attempt with unknown outcome must be resolved from the persisted token/credential state; do not issue duplicate resets that remain simultaneously valid without explicit policy.

## 10.3 Recovery when phone/email is lost

Recovery must not be reduced to “send OTP to a new number.” It needs proof of account ownership through already verified channels or a separately reviewed recovery process.

Possible methods require product/security approval:
- verified existing email;
- verified existing mobile;
- previously authenticated trusted session with step-up;
- manual support-assisted identity recovery with strong evidence and dual review.

Support Agent access is not proof of account ownership. Support must not change a user's phone/email or password merely because someone requests it.

**Decision required:** Recovery precedence if a user has lost their verified phone, email verification requirement, manual recovery evidence, approver role, waiting period and notification rules.

# 11. Account suspension, closure and identity merge

## 11.1 Suspension

- Suspension is a server-enforced account state, not just a disabled UI.
- Revoke or deny all sessions promptly.
- Block new login and protected actions.
- Preserve financial, tenancy and audit facts.
- Allow only narrowly defined appeal/recovery/support flows.
- Record actor, reason, time, scope, review and reinstatement status.

## 11.2 Account closure

- Require recent authentication/step-up.
- Explain dependencies and retention before final closure.
- Check legal holds, active organization ownership, active tenancy roles, unpaid financial obligations, pending payments/refunds, deposits, and required records.
- A primary owner must transfer ownership or close/transfer the organization through the separate workflow.
- Revoke sessions and credentials after closure is accepted.
- Anonymize/delete only data permitted by the retention policy.
- Preserve required financial/audit facts with personal identifiers minimized/pseudonymized where lawful.
- Closure is not deletion of an organization's rental history.

## 11.3 Account merge

- Never automatically merge two users due to matching contact values or names.
- Require proof of control over both identities or a reviewed recovery process.
- Identify conflicting workspaces, owner memberships, tenant profiles, invitations, sessions, applications and financial records.
- Preserve original actor/audit attribution.
- Use an explicit merge map and transaction/reconciliation plan.
- Reject merge if it would create conflicting primary ownership or corrupt financial/legal relationships.

# 12. Platform administrator authentication

Platform roles are separate from organization membership and are defined in ROLE-PERMISSIONS-MATRIX.md.

Recommended controls:
- MFA is mandatory for Platform Super Admin and Platform Admin.
- Require step-up re-authentication for grant changes, support access, organization suspension, user suspension and high-risk moderation.
- Privileged session/elevation should have shorter lifetime than ordinary owner sessions.
- Super Admin creation/promotion must not be self-service and requires independent governance approval.
- Support elevation is ticket/case-scoped, time-limited, least-privilege and audited.
- Do not silently impersonate a customer.
- Revocation of a platform grant must invalidate privileged authorization promptly.

**Decision required:** MFA methods, privileged-session duration, Super Admin grant approval count, emergency break-glass policy, and support access model.

# 13. API and cookie contract

The canonical endpoint inventory lives in API-ROUTES.md. Authentication endpoints include:

| Method | Route | Purpose |
|---|---|---|
| POST | /api/v1/auth/register | Create pending account; mobile required |
| POST | /api/v1/auth/verify-phone | Verify registration or phone-change challenge |
| POST | /api/v1/auth/resend-phone-otp | Resend/rotate phone challenge |
| POST | /api/v1/auth/verify-email | Verify email if enabled/required |
| POST | /api/v1/auth/resend-email-verification | Resend email verification |
| POST | /api/v1/auth/login | Authenticate with approved identifier |
| POST | /api/v1/auth/logout | Revoke current session |
| POST | /api/v1/auth/logout-all | Revoke all sessions |
| GET | /api/v1/auth/me | Minimal authenticated identity and verification state |
| POST | /api/v1/auth/password/forgot | Generic recovery initiation |
| POST | /api/v1/auth/password/reset | Consume reset token |
| POST | /api/v1/auth/password/change | Authenticated password change |
| POST | /api/v1/auth/phone/change | Start new-phone verification |
| POST | /api/v1/auth/phone/change/confirm | Complete verified phone change |
| POST | /api/v1/auth/email/change | Start email-change verification, if supported |
| POST | /api/v1/auth/email/change/confirm | Complete email change, if supported |
| GET | /api/v1/me/sessions | List own sessions |
| DELETE | /api/v1/me/sessions/{sessionId} | Revoke own session |
| GET | /api/v1/me/verification-status | Read verification flags |
| POST | /api/v1/me/account-closure | Request controlled account closure |

The existing API-ROUTES.md is authoritative for route namespace and must be updated if implementation route choices change. Email-change routes above are proposed additions and must be confirmed there before implementation.

## 13.1 Safe response behavior

- Return a minimal user DTO (id, display name, verified flags, account state safe for the user).
- Never return password hash, token hash, OTP, reset token, challenge code, secret, full provider payload, or private risk metadata.
- Set/clear cookies server-side; do not send session secret in JSON.
- Use no-store caching headers for identity/session endpoints.
- Return generic public messages for identity-existence-sensitive operations.
- Include requestId and stable error code.
- Do not reveal whether a phone/email is registered.

# 14. Data model and persistence requirements

See DATABASE-SCHEMA.md for the field-level target. Authentication persistence should support:
- users;
- credentials;
- sessions;
- phone_verification_challenges;
- email_verification_challenges when email flow exists;
- password_reset_tokens;
- login_attempts / security events;
- pending registrations or destination reservations if needed;
- outbox delivery intent;
- audit logs for sensitive identity/security events.

Important constraints:
- Unique normalized verified identity under the chosen pending reservation policy.
- Unique session token hash.
- One-time challenge consumption.
- Bounded non-negative attempt/send counters.
- Expiry and status indexes for challenge cleanup.
- One active challenge/reservation per destination and purpose if selected.
- Reset token hash unique and single-use.
- Session user FK with intentional deletion policy.
- Raw secrets never persisted in plaintext.

Do not store OTP or reset token in ordinary outbox JSON. If the application generates OTP itself and an asynchronous worker must deliver it, use a short-lived encrypted payload protected by envelope encryption/KMS and delete/redact it after delivery/expiry. Alternatively use a provider-managed verification challenge. The verification design must select one model and document the secret's lifetime.

# 15. Monitoring, security events and operational controls

Measure:
- registration attempt/success/failure rates;
- OTP send/verify success, delivery-unknown and provider latency;
- resend frequency and rate-limit events;
- OTP wrong-attempt and lockout rates;
- login success/failure and suspicious credential stuffing;
- password reset request/completion;
- phone/email change outcomes;
- active sessions and revocation latency;
- account suspension/closure;
- platform admin step-up/MFA failures.

Alerts:
- OTP send spikes to one number/range/IP;
- repeated verification guessing;
- unusual country/ASN/device patterns if collected lawfully;
- login spray/credential stuffing;
- rapid account/contact changes;
- repeated session token misuse;
- failed security event delivery or audit write;
- privileged account elevation/grant changes.

Logs must redact phone/email where practical (masked display only), never include OTP/password/token, and use request/correlation IDs. Avoid high-cardinality metrics labels containing account identifiers.

# 16. Required authentication test matrix

Run unit, API, integration and end-to-end tests. Use PostgreSQL for uniqueness/transaction tests and fake provider adapters for delivery behavior.

### Registration and phone
1. Missing mobile number is rejected.
2. Malformed/ambiguous phone is rejected or normalized using selected country context.
3. India local number and E.164 equivalent normalize to the same canonical identity.
4. International number follows supported-country policy.
5. Duplicate verified phone cannot create a second active account.
6. Two concurrent registration attempts for same phone result in one reserved/verified identity.
7. Pending registration cannot create a workspace.
8. Valid OTP completes verification once.
9. Expired/consumed/superseded/locked OTP is rejected.
10. OTP is bound to phone and purpose.
11. Provider timeout does not incorrectly mark delivered or failed.
12. Resend cooldown and multi-dimensional rate limits are enforced.

### Email and contact changes
13. Email verification is handled according to the approved policy.
14. Email change does not replace old email until new address is verified.
15. Phone change does not replace old number until new number is verified.
16. Duplicate phone/email change fails atomically without changing current identity.
17. Old contact notification is queued according to privacy policy.

### Login and sessions
18. Unknown identifier and wrong password return generic public response.
19. Pending, suspended and closed users cannot authenticate.
20. Session token is opaque and DB stores only hash.
21. HttpOnly/Secure/SameSite/host-only cookie attributes are verified.
22. CSRF/Origin checks reject untrusted mutation requests.
23. Logout revokes current session.
24. Logout-all revokes all active sessions.
25. Session ID rotation invalidates prior token.
26. Expired/revoked session is rejected on next protected request.
27. Membership/role revocation takes effect without trusting cached role claims.

### Recovery and closure
28. Forgot-password does not reveal account existence.
29. Reset token is hashed, expires and is single-use under concurrent requests.
30. Password reset revokes sessions and requires fresh login.
31. Recovery cannot use unverified new contact.
32. Account closure checks owner/tenancy/financial dependencies and retention.
33. Account merge is not automatic and preserves historical actor attribution.

### Platform security
34. Platform Super Admin/Admin requires configured MFA/step-up.
35. Platform grant revocation invalidates privileged access.
36. Support Agent cannot change user credentials or contact without separately approved recovery workflow.
37. Break-glass access expires and is audited.

---

# 17. Product/security decisions still open

| ID | Decision | Blocks |
|---|---|---|
| AUTH-DEC-001 | Is email verification mandatory before workspace creation? | Registration activation |
| AUTH-DEC-002 | Login by email or phone, or email only? | Login UI/API |
| AUTH-DEC-003 | OTP length, TTL, attempt cap, resend cooldown and daily limits? | Verification |
| AUTH-DEC-004 | SMS provider and provider-managed vs Nestora-generated OTP? | Delivery architecture |
| AUTH-DEC-005 | Pending phone reservation expiry and duplicate signup behavior? | Identity constraints |
| AUTH-DEC-006 | Password minimum/maximum and breached-password policy? | Registration/password |
| AUTH-DEC-007 | Absolute/idle session lifetimes, concurrent-session cap, remember-me? | Session |
| AUTH-DEC-008 | MFA for platform admins: methods, recovery and privileged session expiry? | Platform admin |
| AUTH-DEC-009 | Recovery if verified phone/email is lost? | Account recovery |
| AUTH-DEC-010 | Notify old phone/email on contact changes? | Contact change |
| AUTH-DEC-011 | Manual support-assisted account recovery evidence and approvals? | Support |
| AUTH-DEC-012 | Account closure cooling-off, retention and anonymization periods? | Closure |
| AUTH-DEC-013 | How are email change and email verification exposed if email verification is optional? | Contact management |

Do not block unrelated M0 engineering foundation work on all these decisions. Do not implement the affected security boundary until its required policy is approved.

# 18. Implementation acceptance checklist

Authentication is ready for implementation only when:
- Registration schema has required mobile and E.164 normalization.
- Phone verification is mandatory and purpose-bound.
- Email verification policy is decided or clearly gated.
- Password hashing settings are benchmarked and configured.
- Session token format/storage/cookie/CSRF behavior is documented.
- Challenge delivery protects OTP secrets across asynchronous worker boundaries.
- Rate limiting and abuse controls have explicit storage/window behavior.
- Contact change and recovery cannot be used to take over another account.
- Suspension, revocation and closure semantics are defined.
- API DTOs never expose secrets.
- Every critical flow has tests for duplicate, expiry, replay, timeout and concurrency.
- Security events and logs are privacy-safe.
- Typecheck, lint, tests and build pass after implementation.

# 19. Related documents

- [Canonical Product Requirements](PRD.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [Verification Flows](VERIFICATION-FLOWS.md)
- [API Route Inventory](API-ROUTES.md)
- [API Business Logic](API-BUSINESS-LOGIC.md)
- [Role and Permissions Matrix](ROLE-PERMISSIONS-MATRIX.md)
- [Authorization Model](AUTHORIZATION.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Security](SECURITY.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
- [Mobile App Architecture and native authentication ADR requirements](MOBILE-APP-ARCHITECTURE.md)
