# TypeScript Monorepo Folder Structure

```text
nestora/
  apps/
    web/
      app/
        (public)/
        (auth)/
        (owner)/
        (manager)/
        (tenant)/
        (admin)/
        api/v1/
      components/{ui,layouts,shared}/
      features/{authentication,workspace,properties,marketplace,tenants,tenancy,billing,payments,expenses,maintenance,reports}/
      hooks/
      lib/
      providers/
      store/
      styles/
    worker/src/{jobs,processors,schedules,services}/
  packages/
    database/{prisma/{schema.prisma,migrations,seed.ts},src/client.ts}
    domain/{identity,organizations,access-control,properties,marketplace,tenants,tenancy,billing,payments,accounting,operations}/
    shared/{constants,enums,schemas,errors,utils,contracts}/
    config/{eslint,typescript,environment}/
    ui/{components,tokens}/
  docs/
  scripts/
  package.json
  pnpm-workspace.yaml
  turbo.json
  tsconfig.base.json
```

## Domain module convention
Each domain package contains application use cases, domain rules/errors, repository interfaces, infrastructure adapters, Zod validation schemas, and an explicit public index. Keep dependencies pointing inward: domain does not depend on Next.js, React, or Prisma implementation details.

## Web feature convention
A feature owns components, hooks, API service functions, schemas, and formatters. UI calls versioned API endpoints; it does not import Prisma or repository modules.

## Naming and exports
Use TypeScript files (.ts/.tsx), PascalCase types/components, camelCase functions/variables, explicit exports, and path aliases defined centrally. Avoid circular dependencies and giant shared utility folders. Monorepo packages must declare dependencies explicitly.
