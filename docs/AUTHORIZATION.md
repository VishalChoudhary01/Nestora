# Authorization Model

## Principals
- Platform administrator: platform moderation/support permissions.
- Organization primary owner: full workspace control within platform policy.
- Manager: operational permissions plus assigned properties.
- Accountant: explicitly granted financial permissions.
- Operations staff: explicitly granted operational permissions.
- Tenant: access derived from tenant profile and tenancy relationship; not organization staff.
- Public visitor: published marketplace fields only.

Use permission/capability keys rather than scattered role-name checks. Roles bundle permissions; policies evaluate permission plus resource scope.

## Workspace and property authorization
Every protected workspace action requires an authenticated user, active organization membership, valid membership status, required permission, and property assignment where applicable. Resolve organization from trusted server-side session/membership context. Never trust a browser-supplied organization ID.

## Tenant authorization
Tenant access is checked through linked tenant profile, tenancy, and requested resource. A tenant sees only their own authorized agreements, invoices, payments, receipts, maintenance requests, and notices. Historical access follows explicit policy and does not grant access to another tenant.

## Owner invariant
Primary owner must be an active member with owner authority in the same organization. Owner transfer is transactional, audited, and invalidates or updates relevant authorization context.

## Enforcement
- Server-side checks in application use cases/policies.
- Organization-scoped repository queries.
- Composite database foreign keys.
- Property assignment checks.
- Audit sensitive actions.
- UI route guards are usability only, never security boundaries.

## Required tests
Cross-org access denied; unassigned manager denied; revoked membership denied; tenant A cannot access tenant B; client ID tampering denied; owner transfer leaves exactly one primary owner.
