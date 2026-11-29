# System Architecture

## Topology

```mermaid
flowchart TB
  Clients[Public / Owner / Manager / Tenant / Future Mobile]
  Web[Next.js App Router - TypeScript]
  Routes[Versioned Route Handlers]
  Auth[Authentication + Authorization]
  App[Application Use Cases]
  Domain[Domain Modules]
  DB[(PostgreSQL)]
  Redis[(Redis Queue)]
  Worker[Separate TypeScript Worker]
  Storage[(Private Object Storage)]
  Gateway[Razorpay Adapter]
  SMS[SMS / OTP Provider]
  Email[Email Provider]
  Clients --> Web --> Routes --> Auth --> App --> Domain --> DB
  App --> Redis --> Worker
  Worker --> DB
  App --> Storage
  Worker --> Storage
  App --> Gateway
  App --> SMS
  App --> Email
```

## Layers
1. Presentation: Next.js pages, layouts, server/client components, feature UI.
2. Transport: Route Handlers, request parsing, auth context, Zod validation, rate limits, request IDs, DTO serialization.
3. Application: use cases such as CreateProperty, PublishListing, GenerateInvoice, AllocatePayment.
4. Domain: invariants, state transitions, policies, domain errors.
5. Infrastructure: Prisma repositories, queue, payment/SMS/email/storage adapters.
6. Persistence: PostgreSQL, migrations, constraints.
7. Worker: durable asynchronous processors.

Routes remain thin. UI does not import Prisma. Domain/application modules do not depend on React or Next request objects.

## Domain boundaries
Identity; Organizations; Access Control; Properties; Marketplace; Tenants; Tenancy; Billing; Payments; Accounting; Operations; Notifications; SaaS Administration.

Each domain owns application use cases, validation, repository contracts, and domain rules. Cross-domain workflows coordinate through explicit application services and transaction boundaries.

## Request flow
HTTP request → parse → authenticate → resolve active organization from session/membership → Zod validate → authorize resource/property scope → application use case → domain rules → Prisma transaction → outbox/job record if needed → explicit response DTO.

## Transactions and async work
Use transactions for invitation acceptance, tenancy activation, payment allocation, ledger posting, and owner transfer. Never hold DB transactions open across external network calls. Use an outbox when a committed DB change must reliably enqueue work. Workers tolerate redelivery.

## Multi-tenancy
Organization-owned tables carry organization_id. Use composite keys/FKs to prevent cross-organization references. Every repository method requires server-resolved organization context.

## Scaling
Start with query-driven indexes, cursor pagination, connection pooling, bounded worker concurrency, and observability. Add specialized search infrastructure or microservices only after measured need.
