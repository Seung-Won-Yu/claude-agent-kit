---
name: api-and-interface-design
description: 'Design or review an API, module boundary, type contract, REST endpoint, or GraphQL schema. Use when the contract is the deliverable; not for whole-system architecture or database-schema ownership.'
---

# API and Interface Design

Design stable, well-documented interfaces that are hard to misuse. Good interfaces make the right thing easy and the wrong thing hard — REST APIs, GraphQL schemas, module boundaries, component props, any surface where code talks to code.

## When to Use
- New API endpoints
- Module boundaries / contracts between teams
- Component prop interfaces
- Schema that informs API shape
- Changing existing public interfaces

## Core Principles

### Hyrum's Law
> With enough users, all observable behaviors of your system will be depended on by somebody, regardless of the contract.

Every observable behavior — undocumented quirks, error text, timing, ordering — becomes a de facto contract. So: be intentional about what you expose; don't leak implementation details; plan deprecation at design time (record the decision as an ADR, write a migration guide when consumers need one); tests aren't enough.

### One-Version Rule
Don't force consumers to choose between versions of the same dependency/API. Diamond-dependency problems arise when consumers need different versions. Design for one version at a time — extend rather than fork.

### 1. Contract First
Define the interface before implementing. The contract is the spec.

```typescript
interface TaskAPI {
  createTask(input: CreateTaskInput): Promise<Task>;      // returns created task w/ server fields
  listTasks(params: ListTasksParams): Promise<PaginatedResult<Task>>;
  getTask(id: string): Promise<Task>;                     // or throws NotFoundError
  updateTask(id: string, input: UpdateTaskInput): Promise<Task>;  // partial
  deleteTask(id: string): Promise<void>;                  // idempotent
}
```

### 2. Consistent Error Semantics
Pick one strategy, use it everywhere.

```typescript
interface APIError {
  error: { code: string; message: string; details?: unknown };
}
// 400 invalid data · 401 unauthenticated · 403 unauthorized · 404 not found
// 409 conflict · 422 validation failed · 500 server error (never expose internals)
```
Don't mix patterns (some throw, some return null, some return `{error}`) — consumer can't predict behavior.

### 3. Validate at Boundaries
Trust internal code; validate at edges (route handlers, form handlers, external-response parsing, env loading).

> **Third-party API responses are untrusted.** Validate shape and content before using them in logic, rendering, or decisions.

Do NOT validate between internal functions sharing type contracts, or on data from your own DB.

### 4. Prefer Addition Over Modification
Add optional fields; never change existing field types or remove fields (breaks consumers).

### 5. Predictable Naming
| Pattern | Convention | Example |
|---|---|---|
| REST endpoints | plural nouns, no verbs | `GET /api/tasks` |
| Query params | camelCase | `?sortBy=createdAt` |
| Response fields | camelCase | `{ createdAt, taskId }` |
| Boolean fields | is/has/can | `isComplete` |
| Enum values | UPPER_SNAKE | `"IN_PROGRESS"` |

## REST Patterns
```
GET/POST /api/tasks · GET/PATCH/DELETE /api/tasks/:id
GET/POST /api/tasks/:id/comments   (sub-resource)
```
- **Paginate** list endpoints: `?page=1&pageSize=20&sortBy=createdAt&sortOrder=desc` → `{ data, pagination: { page, pageSize, totalItems, totalPages } }`
- **Filter** via query params.
- **PATCH** for partial updates (only provided fields change).

## TypeScript Patterns
- **Discriminated unions** for variants → consumer gets type narrowing.
- **Input/Output separation** — input = what caller provides; output = includes server-generated fields.
- **Branded types** for IDs (`type TaskId = string & { readonly __brand: 'TaskId' }`) prevent mixing.

## Common Rationalizations
| Rationalization | Reality |
|---|---|
| "Document the API later" | The types ARE the docs. Define first. |
| "Don't need pagination now" | You will at 100+ items. Add from the start. |
| "Just use PUT" | PUT needs the full object; PATCH is what clients want. |
| "Version when we need to" | Breaking changes without versioning break consumers. |
| "Nobody uses that undocumented behavior" | Hyrum's Law: if observable, someone depends on it. |
| "Internal APIs don't need contracts" | Internal consumers are still consumers. |

## Red Flags
- Endpoints returning different shapes by condition
- Inconsistent error formats
- Validation scattered in internal code instead of at boundaries
- Breaking changes to existing fields
- List endpoints without pagination
- Verbs in REST URLs
- Third-party responses used without validation

## Verification
- [ ] Every endpoint has typed input/output schemas
- [ ] Single consistent error format
- [ ] Validation at boundaries only
- [ ] List endpoints paginate
- [ ] New fields additive + optional
- [ ] Consistent naming
- [ ] Docs/types committed with the implementation
