# Security and Privacy Requirements

## Threat priorities
Protect credentials/sessions, phone/email identifiers, tenant PII, identity documents, organization boundaries, financial records, webhooks, owner/admin actions, and storage. Treat browser input, uploads, webhooks, job payloads, and third-party data as untrusted.

## Authentication
Argon2id; high-entropy opaque sessions with only hashes stored; HttpOnly/Secure/SameSite cookies; CSRF for cookie mutations; rotation/expiry/revocation; required phone OTP with hash/provider reference, short expiry, attempts, cooldown, and rate limits; single-use password reset; generic public responses to reduce enumeration.

## Authorization
Enforce organization and property scope on every resource. Composite FKs provide integrity backstop. Tenant access is tied to tenant profile/tenancy. Platform admin is separate. Never rely on UI guards or client-provided IDs. Audit owner transfer, membership changes, financial writes, document access, and moderation.

## API and files
Zod validation; rate limits for auth/OTP/public applications/search/payment; safe redirects and CORS; security headers; safe user content rendering; upload size/type inspection; private object storage and short-lived signed URLs; server-only Prisma/provider modules. No stack traces, secrets, or sensitive data in responses/logs.

## Payments
Verify webhook signature against raw body; deduplicate events; use idempotency; validate amount/currency/order server-side; never store card/CVV/payment secrets; reconcile captures, fees, refunds, and settlements.

## Privacy operations
Define notice/consent, minimization, purpose limitation, retention, correction/export/deletion/anonymization, backup expiry, and incident response. Get qualified review of applicable India privacy, rental, tax, consumer, and payment obligations before launch; this is not legal advice.
