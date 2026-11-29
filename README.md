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

## Documentation

- [Product requirements](docs/PRODUCT-REQUIREMENTS.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Architecture decisions (ADR)](docs/ADR.md)
- [Database schema](docs/DATABASE-SCHEMA.md)
- [ERD](docs/ERD.md)
- [Migration plan](docs/DATABASE-MIGRATIONS.md)
- [TypeScript folder structure](docs/FOLDER-STRUCTURE.md)
- [API contracts](docs/API-CONTRACTS.md)
- [Authentication and required mobile](docs/AUTHENTICATION.md)
- [Authorization](docs/AUTHORIZATION.md)
- [Financial domain](docs/FINANCIAL-DOMAIN.md)
- [Payment flows](docs/PAYMENT-FLOWS.md)
- [Security and privacy](docs/SECURITY.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Implementation roadmap](docs/IMPLEMENTATION-ROADMAP.md)
- [Engineering standards](docs/ENGINEERING-STANDARDS.md)

## Repository status
These documents define the approved target architecture and implementation plan. They do not claim that application domains, schema, migrations, integrations, or infrastructure are already implemented.

Update relevant docs and ADRs whenever implementation changes an architectural decision. Code, migration SQL, and tests must agree with documented invariants.
