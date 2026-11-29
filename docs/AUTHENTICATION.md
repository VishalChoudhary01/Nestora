# Authentication and Registration

## Required registration fields
- Full name.
- Email address.
- **Mobile number (required).**
- Password.
- Acceptance of applicable terms/privacy notices.

Normalize phone numbers to E.164 before persistence. UI may default to India (+91), but support valid international numbers. Store as VARCHAR/string, never numeric. Canonical phone identity must be unique. Do not merge accounts based only on unverified contact text.

## Registration lifecycle
```mermaid
sequenceDiagram
  participant U as User
  participant API as Nestora API
  participant DB as PostgreSQL
  participant SMS as OTP Provider
  U->>API: Register(name,email,phone,password)
  API->>API: Validate and normalize E.164
  API->>DB: Create pending account and challenge
  API->>SMS: Send OTP
  U->>API: Verify challenge and code
  API->>DB: Verify hash, expiry, attempts; consume once
  API->>DB: Mark phone verified; create session
  U->>API: Create workspace
  API->>DB: Create organization + primary owner membership
```

Phone verification is required before workspace creation and protected product actions. Registration retries must not create duplicate accounts.

## OTP controls
- Cryptographically secure random codes.
- Store keyed hash or provider challenge reference, never plaintext OTP.
- Short expiry, single use, bounded attempts.
- Resend cooldown and per-number/IP/account rate limits.
- Supersede prior challenges according to explicit policy.
- Bind challenge to purpose and destination.
- Never log OTP, password, raw session token, or provider secret.

## Sessions and passwords
Hash passwords with Argon2id. Generate high-entropy opaque session tokens and store only token hashes. Cookies are HttpOnly, Secure in production, appropriately SameSite, narrow-path, and expiring. Rotate after authentication and sensitive changes. Revoke on logout, reset, suspension, or suspicious activity. Enforce expiry/revocation server-side. Protect cookie-authenticated mutations with CSRF controls.

## Phone changes and recovery
Changing a phone requires an authenticated session and verification of the new number. Keep old number until new verification succeeds; enforce uniqueness transactionally and audit the change. Password reset tokens are random, single-use, short-lived, and stored hashed. Public responses resist account enumeration.

## TypeScript boundaries
Use Zod schemas for Register, VerifyPhone, ResendOTP, Login, and ResetPassword. Use a maintained phone-number parsing library; do not implement country rules with a handwritten regex. SMS provider access is server-only behind an adapter.
