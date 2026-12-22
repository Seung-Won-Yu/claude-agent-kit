---
name: security-and-hardening
description: 'Review or harden auth, permissions, secrets, tenant isolation, payments, webhooks, sensitive data, or untrusted input. Use when security is the deliverable or a material boundary; not for every ordinary feature.'
---

# Security and Hardening

Treat every external input as hostile, every secret as sacred, every authorization check as mandatory. Security is a constraint on every line that touches user data, auth, or external systems.

## When to Use
User input, auth/authz, storing/transmitting sensitive data, external integrations, file uploads/webhooks/callbacks, payment or PII.

## Three-Tier Boundary

### Always (no exceptions)
- Validate all external input at the boundary (routes, form handlers)
- Parameterize all DB queries — never concatenate user input into SQL
- Encode output to prevent XSS (use framework auto-escaping)
- HTTPS for all external comms
- Hash passwords with bcrypt/scrypt/argon2 (never plaintext)
- Security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options)
- httpOnly + secure + sameSite session cookies
- `npm audit` (or equivalent) before every release

### Ask First (human approval — irreversible/sensitive)
New/changed auth flows · storing new sensitive-data categories (PII, payment) · new external integrations · CORS changes · file-upload handlers · rate-limit/throttle changes · granting elevated permissions/roles.

### Never
- Commit secrets (keys, passwords, tokens)
- Log sensitive data (passwords, tokens, full card numbers)
- Trust client-side validation as a security boundary
- Disable security headers for convenience
- `eval()` / `innerHTML` with user data
- Auth tokens in client-accessible storage (localStorage)
- Expose stack traces / internal errors to users

## OWASP Top-10 Prevention (patterns)

**Injection** — parameterize:
```typescript
const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);   // not string concat
```
**Broken auth** — bcrypt (salt rounds ≥ 12); sessions `{ httpOnly: true, secure: true, sameSite: 'lax', maxAge }`; secret from `process.env`.

**XSS** — rely on framework escaping (`<div>{userInput}</div>`); if you must render HTML, `DOMPurify.sanitize()` first.

**Broken access control** — check authorization, not just authentication. Verify the authed user owns the resource before mutating:
```typescript
if (task.ownerId !== req.user.id) return res.status(403).json({ error: { code: 'FORBIDDEN' } });
```
**Misconfiguration** — `helmet()`, explicit CSP, CORS restricted to known origins (no `*` with credentials).

**Sensitive data exposure** — strip secret fields from responses (`const { passwordHash, resetToken, ...publicFields } = user`); secrets from env, fail fast if missing.

## Input Validation
Schema-validate at the route handler (e.g. zod `safeParse` → 422 with `details` on failure). File uploads: allowlist mime types, cap size, check magic bytes if critical (don't trust extension).

## Rate Limiting
General API window + a stricter limit on `/api/auth/` (e.g. 10 attempts / 15 min).

## Secrets
`.env.example` committed (placeholders); `.env`, `.env.local`, `*.pem`, `*.key` gitignored. Before committing:
```bash
git diff --cached | grep -i "password\|secret\|api_key\|token"
```

## Triaging `npm audit`
critical/high + reachable in prod → fix now; not reachable (dev-only/unused path) → soon, not a blocker. moderate → next release (prod) / backlog (dev). low → routine updates. When deferring, document reason + review date. Key question: is the vulnerable function actually on your code path, runtime vs dev, exploitable in your deployment context?

## Review Checklist
- Passwords hashed (rounds ≥ 12); session cookies httpOnly/secure/sameSite; login rate-limited; reset tokens expire
- Every endpoint checks permissions; users access only their own resources; admin actions verify admin role
- All input validated at boundary; queries parameterized; output encoded
- No secrets in code/history; sensitive fields excluded from responses; PII encrypted at rest if applicable
- Security headers set; CORS restricted; deps audited; errors don't expose internals

## Common Rationalizations
| Rationalization | Reality |
|---|---|
| "Internal tool, security doesn't matter" | Internal tools get compromised — weakest link. |
| "Add security later" | Retrofitting is 10× harder. Now. |
| "No one would exploit this" | Automated scanners will. Obscurity ≠ security. |
| "The framework handles it" | Frameworks give tools, not guarantees. |
| "It's just a prototype" | Prototypes become production. |

## Verification
- [ ] `npm audit`: no critical/high
- [ ] No secrets in source/history
- [ ] All input validated at boundaries
- [ ] Authn + authz on every protected endpoint
- [ ] Security headers present (check DevTools)
- [ ] Errors don't expose internals
- [ ] Rate limiting on auth endpoints
