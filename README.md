# Nestora

Nestora is an India-first rental property management SaaS with an integrated rental marketplace. It connects property owners, their teams, tenants, and rental seekers through one property and financial system of record.

## Approved technical baseline

| Concern | Decision |
|---|---|
| Web | Next.js App Router |
| Language | TypeScript, strict mode |
| Styling | Tailwind CSS v4 |
| Backend | Modular monolith; versioned Route Handlers |
| Database / ORM | PostgreSQL / Prisma |
| Authentication | Custom server-managed sessions |
| Registration | Mobile number required; E.164 normalization and OTP verification |
| Marketplace | Integrated with rental inventory |
| Payments | Online and offline; Razorpay initially behind adapter |
| Background jobs | Redis-backed durable queue + separate worker |
| Storage | Private S3-compatible object storage |
| Mobile | Later: Expo / React Native using same API |
| Initial market | India; INR and Asia/Kolkata defaults |

## Documentation — source of truth

### Product and delivery
- [**Canonical Product Requirements Document (PRD)**](docs/PRD.md) — what Nestora is, who it serves, product surfaces, complete rental lifecycle, feature requirements, business rules, acceptance criteria, unresolved decisions, and AI/developer instructions.
- [Product requirements overview](docs/PRODUCT-REQUIREMENTS.md) — earlier requirements baseline; PRD is authoritative.
- [Milestone implementation plan](docs/IMPLEMENTATION-ROADMAP.md)
- [**Canonical business rules**](docs/BUSINESS-RULES.md) — domain invariants and edge-case behavior.
- [**State machines and lifecycle transitions**](docs/STATE-MACHINES.md) — states, guards, actors, side effects, retries, and terminal behavior.
- [**Documentation completion roadmap**](docs/DOCUMENTATION-ROADMAP.md) — current inventory, gaps, required next documents, platform/organization role hierarchy, payment resilience requirements, and authoring order.

### Architecture and data
- [System architecture](docs/ARCHITECTURE.md)
- [Architecture decision record](docs/ADR.md)
- [Detailed entity relationship diagram](docs/ERD.md)
- [Database schema specification](docs/DATABASE-SCHEMA.md)
- [**PostgreSQL constraints and integrity specification**](docs/DATABASE-CONSTRAINTS.md) — composite foreign keys, tenancy/rent overlap, allocation/refund limits, balanced ledger, idempotency, and concurrency enforcement.
- [Database migration plan](docs/DATABASE-MIGRATIONS.md)
- [TypeScript folder structure](docs/FOLDER-STRUCTURE.md)

### Security and application contracts
- [API contracts](docs/API-CONTRACTS.md)
- [**Complete API route specification**](docs/API-ROUTES.md)
- [**API business logic and application use cases**](docs/API-BUSINESS-LOGIC.md)
- [**Role and permissions matrix**](docs/ROLE-PERMISSIONS-MATRIX.md) — platform vs organization roles, permission catalogue, property scopes, tenant/applicant relationships, sensitive approvals, delegation, and authorization tests.
- [**Authentication and account security**](docs/AUTHENTICATION.md) — mandatory mobile registration, phone verification, password/session security, CSRF, recovery, contact changes, and account lifecycle.
- [**Verification flows and OTP security**](docs/VERIFICATION-FLOWS.md) — OTP lifecycle, provider delivery ambiguity, resend/lockout, phone/email changes, recovery, invitation linking, and failure tests. — use-case workflows, authorization, Prisma transaction boundaries, payment/webhook recovery, idempotency, outbox jobs, compensating actions, and testing. — route inventory, HTTP methods, authentication, role/permission requirements, resource scoping, validation, idempotency, response codes, and webhook boundaries.
- [Authentication and required mobile registration](docs/AUTHENTICATION.md)
- [Authorization](docs/AUTHORIZATION.md)
- [Security and privacy](docs/SECURITY.md)

### Financial and operational domains
- [Financial domain](docs/FINANCIAL-DOMAIN.md)
- [Payment flows](docs/PAYMENT-FLOWS.md)
- [Testing strategy](docs/TESTING.md)
- [Deployment and operations](docs/DEPLOYMENT.md)

### Engineering standards
- [Engineering standards](docs/ENGINEERING-STANDARDS.md)
- [Rental SaaS engineering checklist](docs/Engineering%20Standards%20%E2%80%94%20Rental%20SaaS.md)

## Repository status

These documents define the approved target architecture and implementation plan. They do not claim that application domains, database schema, migrations, integrations, or infrastructure are already implemented.

Update relevant documents and ADRs whenever implementation changes an architectural decision. Code, migration SQL, and tests must agree with documented invariants. If documents conflict, the accepted ADR defines the technical decision; the canonical PRD defines product intent and scope; implementation plan defines milestone sequencing and acceptance gates.
