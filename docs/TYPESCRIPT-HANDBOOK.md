# Nestora — TypeScript Handbook & Type-Safety Standard

**Status:** Engineering handbook and target implementation standard. Examples are reference patterns and must be connected to actual module services before production use.  
**Repository baseline reviewed:** Next.js 16.4.6 · React 19.3.0 · TypeScript dependency range ^5 · strict: true · allowJs: true  
**Target:** TypeScript for application, domain, server, worker, test and script code  
**Runtime validation:** Zod  
**Client state:** Redux Toolkit only for justified client-owned state  
**Server state:** TanStack Query where interactive client-side remote-data caching is needed  
**Forms:** React Hook Form + Zod are intended; verify packages exist before importing  
**Related documents:** ENGINEERING-STANDARDS.md, ARCHITECTURE.md, FOLDER-STRUCTURE.md, FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md, API-CONTRACTS.md, API-ROUTES.md, API-BUSINESS-LOGIC.md, AUTHENTICATION.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, ERROR-HANDLING.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md and TESTING.md.

> TypeScript checks relationships between values at compile time. It does not validate network input, prove authorization, guarantee database constraints or make runtime values trustworthy. Runtime validation and server-side enforcement remain mandatory.

---

## 1. How to use this handbook

Read in order if TypeScript is new. Experienced developers can use the React, API guard and Redux sections as a reference.

The central model:

1. A value exists at runtime.
2. A TypeScript type describes allowed operations at compile time.
3. A runtime validator checks whether an unknown value satisfies a schema.
4. A domain constructor/use case establishes business meaning and invariants.
5. Authorization establishes whether the current actor may perform an operation.
6. The database enforces durable integrity under concurrency.

These are different jobs. A cast such as requestBody.organizationId asserted as OrganizationId changes only the compiler's opinion. It does not validate the ID, prove membership or authorize access.

| Stage | Learn | Expected ability |
|---|---|---|
| 1 | Inference, primitives, objects, arrays, unions | Read/write typed code |
| 2 | null/undefined, unknown, narrowing, guards, never | Handle uncertain values safely |
| 3 | Generics, utility types, discriminated unions | Model domain states |
| 4 | React props, events, state, reducers, hooks | Build typed components |
| 5 | Zod, DTOs, API responses and errors | Validate runtime data |
| 6 | Actor types and server guards | Implement protected APIs |
| 7 | Redux Toolkit store, slices, selectors, thunks | Type global client state |
| 8 | Boundaries, tests and review | Maintain an end-to-end type-safe system |

## 2. Repository baseline and strict TypeScript policy

### 2.1 Current repository configuration

The inspected root tsconfig.json already has:
- strict: true;
- noEmit: true;
- moduleResolution: bundler;
- isolatedModules: true;
- jsx: react-jsx;
- Next.js TypeScript plugin and @/* path alias;
- allowJs: true.

The package manifest includes TypeScript in the ^5 version range and React type packages. The exact installed compiler version is determined by package-lock.json, not by the range alone.

The current config does not yet explicitly enable the additional checks below. Do not claim they are active until the config is changed and CI runs the type checker.

### 2.2 Recommended additional compiler options

Keep the Next.js-generated module, JSX, plugin, paths and include settings unless a real requirement demands a change. Add and validate these options:

~~~json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "noPropertyAccessFromIndexSignature": true,
    "forceConsistentCasingInFileNames": true,
    "noEmit": true
  }
}
~~~

| Option | Benefit |
|---|---|
| strict | Enables strict type checks including noImplicitAny and strictNullChecks |
| noUncheckedIndexedAccess | Array/dictionary lookup may be undefined; force bounds checks |
| exactOptionalPropertyTypes | Distinguishes omitted property from explicitly supplied undefined |
| noImplicitOverride | Requires override for class overrides |
| noFallthroughCasesInSwitch | Prevents accidental switch fallthrough |
| noPropertyAccessFromIndexSignature | Makes dynamic dictionary access explicit |
| forceConsistentCasingInFileNames | Prevents case-only import failures across operating systems |

This is a patch to the existing Next.js config, not a complete replacement tsconfig.json.

### 2.3 JavaScript migration

The repository currently has allowJs: true. The target policy is TypeScript-first:
- New application, domain, server, worker, test and script files must use .ts or .tsx.
- Do not create new .js or .jsx files.
- Inventory existing JavaScript before setting allowJs: false.
- Migrate by feature slice and remove allowJs only when the repository is ready.
- Do not combine a broad migration with an unrelated feature PR.

### 2.4 Required typecheck command

Add a script when package scripts are next updated:

~~~json
{
  "scripts": {
    "typecheck": "tsc --noEmit"
  }
}
~~~

Until then run:

~~~bash
npx tsc --noEmit
~~~

A PR should pass lint, typecheck, relevant tests and the Next.js production build. A running dev server is not proof of type correctness.

## 3. What TypeScript does

TypeScript is a static checker layered over JavaScript. It checks source code before runtime; annotations are erased from runtime output.

~~~ts
const monthlyRent: number = 18000;
const formatted = monthlyRent.toFixed(2);

// Compile-time error: number has no toUpperCase method.
// monthlyRent.toUpperCase();
~~~

Types do not validate JSON or database values. A typed variable may still contain unsafe data if populated using a cast or an unvalidated boundary.

TypeScript is structurally typed: a value generally satisfies an object type when it has the required compatible shape. This is useful for composition, but it is not an API field allow-list or access control.

## 4. Inference, annotations and everyday types

Prefer inference for obvious local values:

~~~ts
const organizationName = "Nestora"; // string
const propertyCount = 12;            // number
const isPublished = true;            // boolean
~~~

Add explicit types at public contracts: function parameters, exported return values, component props, DTOs, state machines and empty/null initial state.

### 4.1 Primitive and collection types

~~~ts
const name: string = "Asha";
const unitCount: number = 4;
const enabled: boolean = true;
const email: string | null = null;

type PropertyId = string;
const propertyIds: PropertyId[] = ["p_1", "p_2"];
const immutableIds: readonly PropertyId[] = propertyIds;
~~~

Use lowercase primitive types (string, number, boolean), not boxed String, Number or Boolean.

With noUncheckedIndexedAccess, an array lookup can be undefined:

~~~ts
const firstId = propertyIds[0]; // PropertyId | undefined

if (firstId !== undefined) {
  console.log(firstId.toUpperCase());
}
~~~

Do not silence out-of-range access using a non-null assertion.

### 4.2 Object properties

~~~ts
type TenantProfile = {
  displayName: string;
  email?: string;
  alternatePhone: string | null;
};
~~~

- Required means the property must exist.
- Optional means it may be omitted.
- Nullable means it may explicitly be null.
- Optional and nullable means both omission and null are allowed.

These distinctions matter for PATCH. Omitted normally means unchanged; null means clear only when the API explicitly allows it.

### 4.3 Literal unions

~~~ts
type ListingStatus =
  | "draft"
  | "published"
  | "paused"
  | "rented"
  | "archived";

type SortDirection = "asc" | "desc";
type CurrencyCode = "INR";
~~~

Prefer explicit string literal unions for domain/API states over arbitrary strings or numeric enums.

### 4.4 Derive unions from constant arrays

~~~ts
export const listingStatuses = [
  "draft",
  "published",
  "paused",
  "rented",
  "archived"
] as const;

export type ListingStatus = (typeof listingStatuses)[number];
~~~

This keeps the runtime list and compile-time union aligned. It does not validate an external string; use a schema at runtime.

### 4.5 type versus interface

Both can describe object shapes. Use interface for extendable object contracts when useful; use type for unions, intersections, primitive aliases and computed types. Consistency matters more than declaring one universally superior.

## 5. any, unknown, never and void

### 5.1 any opts out of checking

~~~ts
// Avoid
const response: any = await fetchSomething();
response.data.user.role.doAnything();
~~~

Nestora policy: no new explicit any in application code. Do not fix a type error by making the value any. Isolate unavoidable third-party unsafe values in a narrow adapter and validate them immediately.

### 5.2 unknown is the safe boundary type

~~~ts
function logError(error: unknown): void {
  if (error instanceof Error) {
    console.error(error.message);
    return;
  }

  console.error("Unknown failure");
}
~~~

Use unknown for JSON, caught exceptions, webhook/provider payloads, browser storage and untyped library output. Narrow or validate before accessing fields.

### 5.3 never proves an impossible branch

~~~ts
function assertNever(value: never): never {
  throw new Error("Unexpected state: " + String(value));
}
~~~

Use it for exhaustive switch statements over discriminated unions.

### 5.4 void

Use void when a function intentionally returns no meaningful value. Do not confuse it with every possible use of undefined.

## 6. Null safety and narrowing

With strictNullChecks (included by strict), check missing values before using them.

~~~ts
function getInitial(name: string | null | undefined): string {
  if (!name) return "N";
  return name.trim().slice(0, 1).toUpperCase();
}

const property = properties.find((item) => item.id === requestedId);

if (!property) {
  throw new Error("Property not found");
}

console.log(property.name);
~~~

Optional chaining is useful for presentation, but it must not hide a required missing relationship in a critical domain operation.

Avoid non-null assertions:

~~~ts
// Avoid: no runtime check is performed.
const property = properties.find((item) => item.id === id)!;
~~~

Prefer an explicit guard, a typed not-found error or a constructor that enforces the invariant.

### 6.1 Narrowing methods

~~~ts
function formatValue(value: string | number): string {
  if (typeof value === "number") {
    return value.toLocaleString("en-IN");
  }

  return value.trim();
}
~~~

Other useful narrowing tools include instanceof, in, Array.isArray, equality checks and custom type predicates. Type predicates must genuinely validate what they claim.

### 6.2 Optional property exactness

With exactOptionalPropertyTypes:

~~~ts
type UpdatePropertyInput = {
  description?: string | null;
};

const unchanged: UpdatePropertyInput = {};
const clear: UpdatePropertyInput = { description: null };

// Not allowed unless undefined is explicitly part of the property type:
// const ambiguous: UpdatePropertyInput = { description: undefined };
~~~

Use this distinction consistently in API PATCH contracts and form submission logic.

## 7. Discriminated unions: model legal states

Loose booleans allow contradictory states:

~~~ts
type WeakState<T> = {
  loading: boolean;
  data?: T;
  error?: string;
};
~~~

Prefer one discriminated status:

~~~ts
type AsyncState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };

function describeState<T>(state: AsyncState<T>): string {
  switch (state.status) {
    case "idle": return "Not started";
    case "loading": return "Loading";
    case "success": return "Loaded";
    case "error": return state.message;
    default: return assertNever(state);
  }
}
~~~

Use discriminated unions for API outcomes, payment/refund states, listing/application/tenancy transitions, authenticated actor planes and UI loading states.

Payment must distinguish unknown from failed:

~~~ts
type PaymentUiState =
  | { status: "idle" }
  | { status: "creating_order" }
  | { status: "awaiting_customer"; operationId: string }
  | { status: "verification_pending"; operationId: string }
  | { status: "confirmed"; paymentId: string }
  | { status: "known_failed"; reason: string }
  | { status: "outcome_unknown"; operationId: string }
  | { status: "manual_review"; operationId: string };
~~~

A network timeout does not prove that the provider rejected or rolled back a charge.

## 8. Functions and generics

~~~ts
type PropertyId = string;

function getPropertyLabel(id: PropertyId, name: string): string {
  return name + " (" + id + ")";
}

function firstItem<T>(items: readonly T[]): T | undefined {
  return items[0];
}

type Identifiable = { id: string };

function indexById<T extends Identifiable>(
  items: readonly T[]
): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}
~~~

A generic preserves a relationship between its input and output. Use generics when the relationship is useful across types. Do not make a feature-specific helper generic just to appear advanced.

Type async functions with Promise-aware contracts:

~~~ts
async function getPropertyName(
  propertyId: string
): Promise<string | null> {
  const property = await repository.findById(propertyId);
  return property?.name ?? null;
}
~~~

## 9. Utility types and type operators

~~~ts
type Property = {
  id: string;
  name: string;
  address: string;
  description: string | null;
  status: ListingStatus;
};

type PropertyPreview = Pick<Property, "id" | "name" | "status">;
type PropertyWithoutId = Omit<Property, "id">;
type PropertyDraft = Partial<Pick<Property, "name" | "address">>;
type ReadonlyProperty = Readonly<Property>;
type PropertyKey = keyof Property;
type PropertyName = Property["name"];
~~~

Common utilities:
- Pick<T, K>: select fields.
- Omit<T, K>: remove fields.
- Partial<T>: make fields optional.
- Required<T>: make fields required.
- Readonly<T>: prevent reassignment through that type.
- Record<K, V>: key/value mapping.
- ReturnType<F> and Parameters<F>: derive function contracts.
- Awaited<T>: unwrap Promise-like values.
- NonNullable<T>: remove null and undefined.
- Extract<T, U> and Exclude<T, U>: filter union members.

Do not use Partial<PrismaModel> as an API PATCH DTO. It can accidentally permit ownership, status, balances, relation keys and server-managed fields. Declare allowed input fields explicitly.

### 9.1 as const and satisfies

~~~ts
type NavigationItem = {
  label: string;
  href: string;
  permission?: string;
};

const navigation = [
  { label: "Properties", href: "/workspace/properties", permission: "property.read" },
  { label: "Tenants", href: "/workspace/tenants", permission: "tenant.read" }
] as const satisfies readonly NavigationItem[];
~~~

as const preserves literal values; satisfies checks conformance without widening every literal. Neither validates runtime data.

## 10. React component props

A component's props type is its public contract.

~~~tsx
import type { ReactNode } from "react";

type SectionHeadingProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function SectionHeading({
  title,
  description,
  actions
}: SectionHeadingProps) {
  return (
    <section>
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {actions}
    </section>
  );
}
~~~

Guidelines:
- Use named props types for non-trivial components.
- Make a field optional only when omission is a valid contract.
- Use ReactNode for general renderable children.
- Type callbacks precisely.
- Keep props minimal.
- Avoid any and unnecessary React.FC annotations.
- Components should render UI, not own domain authorization or persistence.

### 10.1 Typed feature component

~~~tsx
type PropertyCardData = {
  id: string;
  name: string;
  city: string;
  unitCount: number;
};

type PropertyCardProps = {
  property: PropertyCardData;
  selected?: boolean;
  onSelect: (propertyId: string) => void;
};

export function PropertyCard({
  property,
  selected = false,
  onSelect
}: PropertyCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(property.id)}
    >
      <span>{property.name}</span>
      <span>{property.city}</span>
      <span>{property.unitCount} units</span>
    </button>
  );
}
~~~

The parent/feature owns data loading and mutation; the server remains authoritative.

### 10.2 Native props and exclusive prop modes

~~~tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type AppButtonProps = ComponentPropsWithoutRef<"button"> & {
  tone?: "primary" | "secondary" | "danger";
  children: ReactNode;
};
~~~

Reuse native props when wrapping a native element. For mutually exclusive modes, use a discriminated union:

~~~ts
type ResourceLinkProps =
  | { mode: "internal"; href: string; externalUrl?: never }
  | { mode: "external"; externalUrl: string; href?: never };
~~~

Still validate external URLs against an allow-list; a prop type alone cannot secure an untrusted URL.

## 11. React events, state and reducers

### 11.1 Event typing

JSX usually infers event types. For separately declared handlers:

~~~tsx
import type { ChangeEventHandler } from "react";

const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => {
  console.log(event.currentTarget.value);
};
~~~

Common types include ChangeEvent<HTMLInputElement>, ChangeEvent<HTMLTextAreaElement>, ChangeEvent<HTMLSelectElement>, FormEvent<HTMLFormElement> and MouseEvent<HTMLButtonElement>. Prefer React's specific event types over broad Event.

### 11.2 State inference and explicit generics

~~~tsx
const [isOpen, setIsOpen] = useState(false);
const [search, setSearch] = useState("");

type Property = { id: string; name: string };

const [selectedProperty, setSelectedProperty] =
  useState<Property | null>(null);

const [properties, setProperties] =
  useState<Property[]>([]);
~~~

Allow inference for obvious values. Add a generic when the initial value is null or an empty collection.

### 11.3 Typed useReducer

~~~ts
type FiltersState = {
  search: string;
  status: ListingStatus | "all";
  page: number;
};

type FiltersAction =
  | { type: "searchChanged"; value: string }
  | { type: "statusChanged"; value: FiltersState["status"] }
  | { type: "pageChanged"; value: number }
  | { type: "reset" };

const initialFilters: FiltersState = {
  search: "",
  status: "all",
  page: 1
};

function filtersReducer(
  state: FiltersState,
  action: FiltersAction
): FiltersState {
  switch (action.type) {
    case "searchChanged":
      return { ...state, search: action.value, page: 1 };
    case "statusChanged":
      return { ...state, status: action.value, page: 1 };
    case "pageChanged":
      return { ...state, page: action.value };
    case "reset":
      return initialFilters;
    default:
      return assertNever(action);
  }
}
~~~

Do not mutate React state. Return new arrays/objects. Redux Toolkit's Immer reducers are a separate case covered in Section 15.

## 12. Forms and Zod: input versus parsed output

Browser values are untrusted. A schema validates and may transform input.

~~~ts
import { z } from "zod";

const propertySearchSchema = z.object({
  query: z.string().trim().max(100),
  limit: z.coerce.number().int().min(1).max(100)
}).strict();

type PropertySearchInput = z.input<typeof propertySearchSchema>;
type PropertySearchOutput = z.output<typeof propertySearchSchema>;
~~~

Use z.input for raw form values and z.output/z.infer for parsed values. They may differ after coercion or transforms.

~~~ts
const result = propertySearchSchema.safeParse({
  query: rawQuery,
  limit: rawLimit
});

if (!result.success) {
  // Map issues to the safe API/form validation contract.
} else {
  const filters: PropertySearchOutput = result.data;
}
~~~

Never type raw JSON as parsed output before parsing.

### 12.1 React Hook Form pattern

When the intended packages are installed and versions verified:

~~~tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const propertyFormSchema = z.object({
  name: z.string().trim().min(1).max(160),
  city: z.string().trim().min(1).max(100)
});

type FormInput = z.input<typeof propertyFormSchema>;
type FormOutput = z.output<typeof propertyFormSchema>;

function PropertyForm() {
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: { name: "", city: "" }
  });

  const onSubmit = form.handleSubmit(async (values) => {
    await saveProperty(values);
  });

  return (
    <form onSubmit={onSubmit}>
      {/* Register fields and render accessible error messages. */}
    </form>
  );
}
~~~

Verify installed React Hook Form, resolver and Zod versions before copying version-specific generic signatures.

For money inputs, keep raw values as text, validate their decimal representation and convert through Nestora's centralized Money module. Do not parse rent with parseFloat and calculate accounting balances using floating-point numbers.

## 13. API DTO types and runtime validation

Separate request DTO, domain command and response DTO.

~~~ts
// Public request shape
type CreatePropertyRequest = {
  name: string;
  city: string;
  propertyType: "residential" | "commercial" | "mixed";
};

// Trusted server command
type CreatePropertyCommand = {
  actorUserId: string;
  organizationId: string;
  name: string;
  city: string;
  propertyType: CreatePropertyRequest["propertyType"];
};

// Explicit response shape
type PropertyResponse = {
  id: string;
  name: string;
  city: string;
  propertyType: CreatePropertyRequest["propertyType"];
  createdAt: string;
};
~~~

Do not use Prisma models or provider SDK objects as public DTOs.

### 13.1 Strict Zod schema

~~~ts
const createPropertySchema = z.object({
  name: z.string().trim().min(1).max(160),
  city: z.string().trim().min(1).max(100),
  propertyType: z.enum(["residential", "commercial", "mixed"])
}).strict();

type CreatePropertyInput = z.infer<typeof createPropertySchema>;
~~~

Strict input schemas help block mass assignment. Do not accept organizationId, ownerUserId, role, permissions, verifiedAt, paymentStatus, paidAmount or provider references unless a specific reviewed endpoint truly allows the field.

### 13.2 Treat request JSON as unknown

~~~ts
const rawBody: unknown = await request.json();
const parsed = createPropertySchema.safeParse(rawBody);

if (!parsed.success) {
  return validationErrorResponse(parsed.error, requestId);
}

const input: CreatePropertyInput = parsed.data;
~~~

Never write request.json() as CreatePropertyInput. That assertion does not validate anything.

## 14. API results and error handling

~~~ts
type AppProblem = {
  code: string;
  message: string;
};

type Result<TData, TError = AppProblem> =
  | { ok: true; data: TData }
  | { ok: false; error: TError };

function propertyLabel(
  result: Result<{ name: string }>
): string {
  if (!result.ok) return "Unable to load property";
  return result.data.name;
}
~~~

Use a discriminated result for expected application outcomes where useful. Unexpected failures should be classified by the shared error mapper.

Caught errors are unknown under strict TypeScript:

~~~ts
try {
  await performOperation();
} catch (error: unknown) {
  if (error instanceof Error) {
    logger.error({ message: error.message });
  } else {
    logger.error({ message: "Unknown failure" });
  }
}
~~~

Do not expose raw exception text, stack traces, SQL, Prisma internals or provider payloads to the browser. Follow ERROR-HANDLING.md.

## 15. Redux Toolkit with TypeScript

Redux Toolkit is for justified client-owned state. Nestora's intended state ownership:
- TanStack Query: remote/server-owned data and client cache where needed.
- Redux Toolkit: cross-feature client-owned state that genuinely needs a shared store.
- React local state/useReducer: local interaction state.
- URL: shareable filters, sort, pagination and navigation state.
- React Hook Form: form draft/validation state.

Do not duplicate every property, invoice, payment or permission in Redux.

### 15.1 Store setup and inferred types

After Redux Toolkit and React Redux are installed:

~~~ts
import { configureStore } from "@reduxjs/toolkit";
import workspaceUiReducer from "@/features/workspace/state/workspaceUiSlice";

export const makeStore = () =>
  configureStore({
    reducer: {
      workspaceUi: workspaceUiReducer
    }
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
~~~

Infer RootState and AppDispatch from the real store, not a manually maintained duplicate interface. In Next.js App Router, avoid a mutable module-global Redux store shared between server requests. Use the correct provider/request lifecycle so private client state cannot leak across identities.

### 15.2 Typed hooks

~~~ts
import {
  useDispatch,
  useSelector,
  type TypedUseSelectorHook
} from "react-redux";

import type { AppDispatch, RootState } from "./store";

export const useAppDispatch = () => useDispatch<AppDispatch>();

export const useAppSelector: TypedUseSelectorHook<RootState> =
  useSelector;
~~~

If the installed React Redux version supports the .withTypes hook API, pre-typed hooks are also appropriate. Check the actual installed version before selecting syntax.

### 15.3 Typed slice

~~~ts
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type WorkspaceUiState = {
  activeOrganizationId: string | null;
  sidebarOpen: boolean;
  density: "comfortable" | "compact";
};

const initialState: WorkspaceUiState = {
  activeOrganizationId: null,
  sidebarOpen: true,
  density: "comfortable"
};

const workspaceUiSlice = createSlice({
  name: "workspaceUi",
  initialState,
  reducers: {
    organizationSelected(
      state,
      action: PayloadAction<string | null>
    ) {
      state.activeOrganizationId = action.payload;
    },
    sidebarToggled(state) {
      state.sidebarOpen = !state.sidebarOpen;
    },
    densityChanged(
      state,
      action: PayloadAction<WorkspaceUiState["density"]>
    ) {
      state.density = action.payload;
    },
    workspaceUiReset() {
      return initialState;
    }
  }
});

export const {
  organizationSelected,
  sidebarToggled,
  densityChanged,
  workspaceUiReset
} = workspaceUiSlice.actions;

export default workspaceUiSlice.reducer;
~~~

Redux Toolkit uses Immer inside slice reducers, so draft-style mutation is safe there. Do not copy this mutation style into normal React state updates.

### 15.4 Typed selectors and dispatch

~~~ts
export const selectActiveOrganizationId = (state: RootState) =>
  state.workspaceUi.activeOrganizationId;

export const selectSidebarOpen = (state: RootState) =>
  state.workspaceUi.sidebarOpen;
~~~

~~~tsx
"use client";

export function WorkspaceSidebarToggle() {
  const dispatch = useAppDispatch();
  const sidebarOpen = useAppSelector(selectSidebarOpen);

  return (
    <button
      type="button"
      aria-pressed={sidebarOpen}
      onClick={() => dispatch(sidebarToggled())}
    >
      Toggle sidebar
    </button>
  );
}
~~~

### 15.5 Async thunk — only when Redux owns the workflow

For normal remote data, use the intended server-state layer. If an async workflow genuinely belongs in Redux, type its argument, result and rejected payload:

~~~ts
type ExportJob = {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
};

type ApiProblem = {
  code: string;
  message: string;
};

export const startExport = createAsyncThunk<
  ExportJob,
  { organizationId: string },
  { rejectValue: ApiProblem }
>(
  "exports/start",
  async (input, thunkApi) => {
    try {
      return await requestExport(input);
    } catch {
      return thunkApi.rejectWithValue({
        code: "EXPORT_START_FAILED",
        message: "Unable to start the export."
      });
    }
  }
);
~~~

In production, preserve the typed API error rather than swallowing every exception into one generic failure. Do not put credentials or authority-bearing roles in thunk arguments.

### 15.6 Redux boundaries

Never store passwords, OTPs, session tokens, provider secrets or private documents in Redux. Clear user/organization-scoped UI state on security-context changes. A Redux activeOrganizationId is navigation state, not proof of membership. Permissions must be enforced on the server.

## 16. API guards: authentication, actor and permission types

TypeScript helps model security contracts. Runtime server code must still resolve session, membership, grants, tenant relationship and scope from authoritative records.

### 16.1 Separate actor planes

~~~ts
type OrganizationPermission =
  | "property.read"
  | "property.create"
  | "property.update"
  | "tenant.read"
  | "invoice.read"
  | "payment.record";

type OrganizationActor = {
  kind: "organization_member";
  userId: string;
  organizationId: string;
  permissions: ReadonlySet<OrganizationPermission>;
};

type TenantActor = {
  kind: "tenant";
  userId: string;
  tenantId: string;
};

type PlatformActor = {
  kind: "platform_operator";
  userId: string;
  platformRole:
    | "super_admin"
    | "platform_admin"
    | "support_agent"
    | "finance_operations"
    | "trust_safety";
};

type AuthenticatedActor =
  | OrganizationActor
  | TenantActor
  | PlatformActor;
~~~

Do not model every authenticated person as an organization member. The discriminant kind forces code to handle security planes explicitly.

### 16.2 Authentication guard contract

~~~ts
async function requireAuthenticatedActor(
  request: Request
): Promise<AuthenticatedActor> {
  // 1. Resolve the HttpOnly session cookie using the session service.
  // 2. Verify token hash, expiry and revocation.
  // 3. Load current account state.
  // 4. Resolve membership, tenant relationship or platform grant.
  // 5. Return a server-created actor or throw a typed 401 error.
  throw new Error("Connect to the actual session service");
}
~~~

This is a type-level contract example, not a production implementation. Never create the actor from request JSON, client headers or a client-supplied role.

### 16.3 Runtime permission guard with a type predicate

~~~ts
function requireOrganizationPermission(
  actor: AuthenticatedActor,
  organizationId: string,
  permission: OrganizationPermission
): asserts actor is OrganizationActor {
  if (actor.kind !== "organization_member") {
    throw new ForbiddenError();
  }

  if (actor.organizationId !== organizationId) {
    throw new NotFoundOrForbiddenError();
  }

  if (!actor.permissions.has(permission)) {
    throw new ForbiddenError();
  }
}
~~~

The assertion is valid only because runtime checks run before returning. The actual implementation must follow the concealment policy and verify current membership/property assignments as required. A type predicate is not itself an authorization control.

### 16.4 Parse identifiers at runtime

~~~ts
const organizationIdSchema = z.string().uuid();

function parseOrganizationId(value: unknown): string {
  return organizationIdSchema.parse(value);
}
~~~

A route parameter is text supplied through a URL. Its static string type does not prove it is valid or authorized.

### 16.5 Next.js Route Handler pattern

Current Next.js App Router supports generated route-aware helpers such as RouteContext. Example for the current Next.js line:

~~~ts
export async function GET(
  request: Request,
  context: RouteContext<"/api/v1/organizations/[organizationId]/properties">
) {
  const requestId = createRequestId();

  try {
    const { organizationId: rawId } = await context.params;
    const organizationId = parseOrganizationId(rawId);
    const actor = await requireAuthenticatedActor(request);

    requireOrganizationPermission(
      actor,
      organizationId,
      "property.read"
    );

    const properties = await listOrganizationProperties({
      actorUserId: actor.userId,
      organizationId
    });

    return Response.json({
      success: true,
      data: properties.map(toPropertyResponse),
      meta: { requestId }
    });
  } catch (error: unknown) {
    return mapErrorToApiResponse(error, requestId);
  }
}
~~~

createRequestId, guards, use case, DTO mapper and error mapper are shared infrastructure contracts. Connect them to actual implementations; do not copy placeholder implementations into production.

Correct sequence:
1. Parse route input.
2. Authenticate using the server session.
3. Resolve actor/security plane.
4. Verify membership, permission and requested scope.
5. Execute a use case that enforces resource scope and business rules again.
6. Serialize an allow-listed response DTO.
7. Map failures using ERROR-HANDLING.md.

### 16.6 POST validation and guard

~~~ts
export async function POST(
  request: Request,
  context: RouteContext<"/api/v1/organizations/[organizationId]/properties">
) {
  const requestId = createRequestId();

  try {
    const { organizationId: rawId } = await context.params;
    const organizationId = parseOrganizationId(rawId);
    const actor = await requireAuthenticatedActor(request);

    requireOrganizationPermission(
      actor,
      organizationId,
      "property.create"
    );

    const rawBody: unknown = await request.json();
    const parsed = createPropertySchema.safeParse(rawBody);

    if (!parsed.success) {
      return validationErrorResponse(parsed.error, requestId);
    }

    const property = await createProperty({
      actorUserId: actor.userId,
      organizationId,
      ...parsed.data
    });

    return Response.json({
      success: true,
      data: toPropertyResponse(property),
      meta: { requestId }
    }, { status: 201 });
  } catch (error: unknown) {
    return mapErrorToApiResponse(error, requestId);
  }
}
~~~

The body schema excludes organization ownership, actor, role, payment status and other server-authoritative fields. The organization identifier comes from a URL but must still match the authenticated actor's server-side membership. The use case must re-check resource and business constraints.

### 16.7 This is not an API guard

~~~ts
type AdminRequest = Request & {
  user: { role: "admin" };
};

// Never cast an inbound request to AdminRequest and trust it.
~~~

A type can describe data established by trusted code. It cannot authenticate the caller.

## 17. Next.js Server/Client boundaries

Server Components are the default in the App Router. Use server-side data access for private data when appropriate.

~~~tsx
type PropertyPageProps = {
  params: Promise<{ propertyId: string }>;
};

export default async function PropertyPage({
  params
}: PropertyPageProps) {
  const { propertyId } = await params;
  const property = await getPropertyForCurrentActor(propertyId);

  return <h1>{property.name}</h1>;
}
~~~

The params type describes URL structure; it does not prove the property exists or is authorized.

Client Components need the use client directive and may use React state/hooks. Keep server modules containing Prisma, credentials, session services or private storage clients outside the client dependency graph.

Do not pass server secrets, Prisma objects, private provider values or unnecessary personal fields to Client Components. Follow FRONTEND-ARCHITECTURE.md for serialization, data ownership and cache isolation.

## 18. Domain types: model meaning, not just database columns

Simple aliases help readability but do not create nominally distinct values:

~~~ts
type UserId = string;
type OrganizationId = string;
type PropertyId = string;
~~~

If accidental ID mixing becomes a demonstrated problem, branded types can help:

~~~ts
type Brand<Value, Name extends string> =
  Value & { readonly __brand: Name };

type OrganizationId = Brand<string, "OrganizationId">;
type PropertyId = Brand<string, "PropertyId">;
~~~

Brands are erased at runtime. Create branded values only after validation through a constructor; never cast arbitrary request input directly to a brand.

### 18.1 Money is not a number

~~~ts
type MoneyDto = {
  amount: string;
  currency: "INR";
};
~~~

Use the approved decimal-safe Money module and serialize monetary amounts as decimal strings plus explicit currency. Never use JavaScript floating-point arithmetic for rent, invoice, payment, allocation, refund, deposit or ledger amounts.

### 18.2 Date-only versus instant

Use date-only values for rental/billing calendar concepts, timezone-aware instants for recorded events, and local schedule times plus an IANA timezone for future local schedules. Do not shift a date-only lease date through UTC.

## 19. Permission configuration with satisfies

~~~ts
const organizationPermissions = [
  "property.read",
  "property.create",
  "property.update",
  "tenant.read",
  "invoice.read",
  "payment.record"
] as const;

type OrganizationPermission =
  (typeof organizationPermissions)[number];

type PermissionMetadata = {
  label: string;
  risk: "normal" | "sensitive" | "critical";
};

const permissionMetadata = {
  "property.read": { label: "View properties", risk: "normal" },
  "property.create": { label: "Create properties", risk: "normal" },
  "property.update": { label: "Update properties", risk: "normal" },
  "tenant.read": { label: "View tenant records", risk: "sensitive" },
  "invoice.read": { label: "View invoices", risk: "sensitive" },
  "payment.record": { label: "Record offline payment", risk: "critical" }
} satisfies Record<OrganizationPermission, PermissionMetadata>;
~~~

satisfies catches missing/incorrect keys in static configuration. It does not grant permission at runtime. Actual grants are loaded and enforced server-side.

## 20. Generic reusable component contracts

~~~tsx
type Column<TItem> = {
  key: string;
  header: string;
  render: (item: TItem) => React.ReactNode;
};

type DataTableProps<TItem> = {
  items: readonly TItem[];
  columns: readonly Column<TItem>[];
  getRowId: (item: TItem) => string;
};
~~~

A generic table preserves the row type throughout column render functions. Avoid untyped any[] columns that erase the relationship.

Selectors should be pure and typed. Do not let UI selectors calculate authoritative rent balances or decide access permissions.

## 21. Type-only imports and module boundaries

~~~ts
import type { PropertyResponse } from "@/features/properties/contracts";
import { getProperty } from "@/features/properties/api";
~~~

Use import type when importing only a type. This makes runtime dependencies clear and reduces accidental server-only imports into browser code.

UI modules should consume safe DTO/view-model contracts, not reach into Prisma/domain infrastructure just to read one field.

## 22. Error handling and typed failures

Do not turn a failed request into a successful empty result:

~~~ts
// Bad: failure appears to be a genuinely empty list.
async function loadProperties() {
  try {
    return await api.getProperties();
  } catch {
    return [];
  }
}
~~~

Prefer a result union:

~~~ts
type PropertiesLoadResult =
  | { ok: true; data: PropertySummary[] }
  | {
      ok: false;
      code: string;
      message: string;
      requestId?: string;
    };
~~~

The UI must distinguish empty, loading, forbidden, not-found, error and unknown states. Unknown payment/refund results preserve operation identity and must not trigger a new charge/refund automatically.

## 23. Type-level and runtime tests

TypeScript compilation does not prove runtime validation or authorization.

Use @ts-expect-error in focused type tests to ensure forbidden assignments stay forbidden:

~~~ts
type CreatePropertyInput = {
  name: string;
  city: string;
};

const valid: CreatePropertyInput = {
  name: "Lake View",
  city: "Patna"
};

// @ts-expect-error ownerUserId is server-controlled.
const invalid: CreatePropertyInput = {
  name: "Lake View",
  city: "Patna",
  ownerUserId: "user_123"
};
~~~

Also test Zod rejection at runtime, guard denial, stale roles, cross-organization reads, money serialization, API envelopes, Redux reducers, selectors, payment unknown states and tenant cache isolation.

A typecheck does not prove that an actor has permission or a webhook signature is valid.

## 24. Anti-patterns and recommended alternatives

| Avoid | Prefer |
|---|---|
| any | unknown, precise DTO, generic or validated type |
| value as SomeType on external input | Zod parse/safeParse |
| Non-null assertion | Explicit null/undefined handling |
| Arbitrary status string | Literal union/discriminated union |
| Many independent workflow booleans | One state union |
| Partial<PrismaModel> as PATCH DTO | Explicit allowed-field DTO |
| Prisma record as component props | API/UI read DTO |
| request.json() as Dto | unknown, then runtime validation |
| catch (error: any) | catch (error: unknown) and narrow |
| Client-supplied role/org as authority | Session-derived actor and server guard |
| Permission check only in UI | Server use-case authorization |
| Money as JS number | Decimal-safe Money and currency |
| Redux copy of all API state | TanStack Query/server-state ownership |
| Global mutable server store | Correct request/provider-scoped store lifecycle |
| Redux for each modal/input | Local state or reducer |
| @ts-ignore | Fix the type or document a narrow exception |

Unsafe escape hatches (any, as unknown as T, non-null assertion, @ts-ignore, broad assertions and disabled strict flags) require review. Isolate unavoidable library-boundary exceptions and add runtime tests.

## 25. Code ownership by layer

Follow FOLDER-STRUCTURE.md for the canonical tree. Ownership principles:

| Layer | Owns | Must not own |
|---|---|---|
| Feature components | Typed props and user interaction | Prisma or authorization authority |
| Feature schemas | Zod forms/request contracts | Persistence |
| Feature API services | Typed HTTP client calls | Browser-side database access |
| Feature state | Local state/justified client slice | Duplicate server truth |
| Domain | Domain types, invariants and pure rules | React/Next.js/Prisma |
| Application | Use cases, commands, results, authorization orchestration | HTTP serialization |
| Infrastructure | Prisma/provider/storage/queue adapters | Public DTO policy |
| Route Handlers | Transport parsing and response mapping | Full business logic |
| Shared contracts | Truly shared wire types | Database entities or secrets |
| Tests | Type/runtime/contract/integration proof | Production bypass endpoints |

Do not maintain duplicated definitions for the same concept in unrelated features. Keep one canonical owner and import in the correct dependency direction.

## 26. Pull request review checklist

### Type safety
- [ ] Strict typecheck passes.
- [ ] No new explicit any or unjustified assertions.
- [ ] Null/undefined and array-index access are handled.
- [ ] State machines use discriminated unions where appropriate.
- [ ] Function and exported component contracts are clear.
- [ ] import type is used for type-only dependencies where appropriate.

### Components and state
- [ ] Props are minimal and correctly optional.
- [ ] Callback input/output types are correct.
- [ ] State is owned by the correct layer.
- [ ] Props and React state are treated immutably.
- [ ] Loading/error/empty/forbidden/unknown states are distinct.
- [ ] Redux contains only justified client-owned state.

### API and security
- [ ] External values remain unknown until runtime validation.
- [ ] DTOs are separate from database/domain records.
- [ ] Actor and permission context come from trusted server-side code.
- [ ] Membership, resource and property scope are checked server-side.
- [ ] Server-managed fields are excluded from input schemas.
- [ ] Responses use explicit allow-listed DTO serializers.
- [ ] Error handling follows ERROR-HANDLING.md.
- [ ] Money/date formats follow domain rules.

### Quality
- [ ] Typecheck, lint and relevant tests pass.
- [ ] New contracts have type and runtime tests.
- [ ] Unsafe exceptions are documented.
- [ ] Relevant docs/ADR are updated when contracts change.

## 27. Suggested learning exercises

Complete in order on a scratch branch:
1. Define Property and derive a preview with Pick.
2. Define ListingStatus and reject invalid runtime strings with Zod.
3. Write findById<T extends { id: string }> safely.
4. Create AsyncState<T> and an exhaustive renderer.
5. Build a typed PropertyCardProps component with onSelect.
6. Build a controlled input with a typed event handler.
7. Implement a reducer with a discriminated action union.
8. Parse unknown with Zod and compare input/output types.
9. Build an API success/failure union and narrow it.
10. Implement a server-side actor guard and test denial for a tenant actor.
11. Build a typed Redux slice and infer RootState/AppDispatch.
12. Prove ownerUserId is rejected by a create-property type.
13. Prove the same field is rejected by a runtime schema.
14. Prove a correctly shaped request without organization permission is denied.

The final exercises show the difference: compile-time types help code authors; runtime validation and authorization protect real requests.

## 28. Adoption sequence

1. Keep current strict: true and verify CI runs tsc --noEmit.
2. Add the typecheck script and require it in CI.
3. Review and enable the additional strict options in Section 2.2.
4. Inventory JavaScript before changing allowJs.
5. Use TypeScript for all new feature code.
6. Centralize DTO schemas, error mapping and safe serializers.
7. Implement server-side actor/permission guards using real session and membership data.
8. Configure typed Redux store/hooks only after Redux Toolkit is installed and a client-state need is accepted.
9. Keep TanStack Query as the intended remote/server-state owner.
10. Add type tests, API schema tests and authorization negative tests.
11. Update this handbook when compiler/package versions or engineering policy changes.

Do not install Redux Toolkit, TanStack Query, Zod or React Hook Form solely because examples appear here. Verify the dependency plan and feature requirement. The repository's package manifest at the time of review did not list these libraries.

## 29. Official learning references

- [TypeScript Documentation](https://www.typescriptlang.org/docs/) — official language learning and reference.
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) — fundamentals.
- [Everyday Types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html) — inference, primitives, arrays, objects and unions.
- [Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) — runtime checks and control-flow analysis.
- [Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html) — reusable type relationships.
- [Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html) — built-in transformations.
- [TSConfig Reference](https://www.typescriptlang.org/tsconfig) — compiler options and strictness.
- [React: Using TypeScript](https://react.dev/learn/typescript) — props, hooks, events, children and React types.
- [Rules of React](https://react.dev/reference/rules) — component purity, immutability and hook rules.
- [Redux Toolkit: TypeScript Usage](https://redux.js.org/usage/usage-with-typescript/) — store, hooks, slices, thunks and selectors.
- [React Redux: TypeScript Usage](https://react-redux.js.org/using-react-redux/usage-with-typescript) — typed React Redux hooks.
- [Next.js: TypeScript](https://nextjs.org/docs/app/api-reference/config/typescript) — App Router TypeScript support and generated helpers.
- [Next.js: Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers) — typed HTTP route handlers.
- [Zod Documentation](https://zod.dev/) — runtime validation and inferred types.

Always use documentation matching the versions in the committed lockfile. An example from a newer major version may not match this repository's installed APIs.

## 30. Final rule: types are contracts, not proof of trust

A strong TypeScript codebase makes illegal combinations harder to express, communicates intent and catches errors during development. It does not prove identity, organization membership, payment capture, webhook authenticity or database integrity.

For Nestora:
- **TypeScript** protects relationships between values in source code.
- **Zod** validates runtime input at trust boundaries.
- **Authentication** establishes who is making the request.
- **Authorization** establishes what the actor may do to a scoped resource.
- **Domain rules** establish whether a business transition is legal.
- **PostgreSQL constraints and transactions** preserve durable invariants under concurrency.
- **Tests and observability** provide evidence that protections work.

Do not remove one layer because another layer is typed. Types, runtime validation, authorization, domain rules, persistence and tests must reinforce one another.
