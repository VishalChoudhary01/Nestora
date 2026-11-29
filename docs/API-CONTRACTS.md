# API Contracts

## Versioning and boundaries
Base path: `/api/v1`. Route Handlers are transport adapters, not business-logic containers. Define request/response DTOs independently from Prisma models. Validate every untrusted input with Zod even though TypeScript is used.

## Endpoint groups

| Domain | Representative endpoints |
|---|---|
| Authentication | POST /auth/register, /auth/verify-phone, /auth/resend-phone-otp, /auth/login, /auth/logout; GET /auth/me; POST /auth/password/forgot, /auth/password/reset |
| Workspace | POST /organizations; GET /organizations; GET /organizations/:id; POST /organizations/:id/invitations |
| Properties | GET/POST /properties; GET/PATCH /properties/:id; POST /properties/:id/units |
| Marketplace | GET /listings; GET /listings/:id; POST /listings/:id/applications; POST /listings/:id/viewings |
| Tenants | GET/POST /tenants; GET/PATCH /tenants/:id |
| Tenancy | GET/POST /tenancies; POST /tenancies/:id/move-in, /move-out, /agreements |
| Billing | GET /invoices; GET /invoices/:id; POST /rent-schedules; restricted POST /billing/generate |
| Payments | POST /payments/offline; POST /payments/orders; POST /payments/webhooks/razorpay; POST /payments/:id/refunds |
| Operations | /expenses, /maintenance-requests, /notifications |
| Reports | /reports/occupancy, /reports/financial |

## Response envelopes

Success:

```json
{
  "success": true,
  "data": {},
  "meta": { "requestId": "req_..." }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be validated.",
    "details": []
  },
  "meta": { "requestId": "req_..." }
}
```

### Error envelope contract

- Every JSON API error uses `success: false`, a stable machine-readable `error.code`, a safe `error.message`, an `error.details` array, and a server-generated `meta.requestId`.
- Return the same request ID in the `X-Request-Id` response header.
- `details` is an empty array when field-level details are not safe or useful. For validation/conflict details, use only public DTO field paths, stable detail codes and safe messages. Never echo submitted secrets or raw invalid values.
- Clients branch on `error.code`, not message text. Error codes are compatibility identifiers and must not be silently repurposed.
- Any additional fields such as retry hints, operation references or unknown-outcome metadata require an explicit compatible contract and must not expose internal/provider data.
- See [ERROR-HANDLING.md](ERROR-HANDLING.md) for HTTP mappings, the error-code catalogue, domain/infrastructure mapping, retry semantics, payment unknown outcomes, frontend/worker recovery and tests.

Never return stack traces, raw Prisma errors, SQL, secrets, provider payloads, or sensitive identity details in production.

## TypeScript contracts
- Define explicit request and response DTOs.
- Infer input types from Zod schemas where practical.
- Keep DTOs distinct from domain entities and Prisma records.
- Serialize Prisma Decimal explicitly as documented decimal strings or integer minor units.
- Prefer discriminated unions; avoid any and validate unknown input.

## Organization context
Resolve active organization from authenticated session and validated membership. Do not trust body/query organizationId as authorization. If an organization ID appears in a route, verify membership, permission, and property assignment.

## Pagination and filtering
Use cursor pagination for high-volume or frequently changing collections. Offset pagination is acceptable for small bounded datasets. Enforce maximum page sizes, allow-listed sort keys, validated filters, and stable cursor ordering.

## Security and reliability
Rate-limit authentication, OTP, public applications, search abuse, and payment endpoints. Use request IDs and consistent error codes. Require idempotency keys for financial mutations. Verify gateway webhooks from raw request bodies. Return only allow-listed public marketplace fields. Keep API contracts compatible with future Expo/React Native clients.
