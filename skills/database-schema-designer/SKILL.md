---
name: database-schema-designer
description: 'Design or optimize a SQL/NoSQL schema, relationships, indexes, constraints, ERD, or migration. Use when the data model is the deliverable; not for whole-system or API design.'
---

# Database Schema Designer

Design optimized, scalable schemas with proper relationships and indexes.

## 1. Gather Requirements
DB type (PostgreSQL/MySQL/MongoDB…), domain, main entities, most-common queries, expected volume/growth, performance needs, compliance constraints.

## 2. Design (best practices)

**SQL:** identify entities/attributes → primary keys (prefer UUID for distributed) → relationships (1:1, 1:N, N:M) → normalize to 3NF (denormalize only for proven read perf) → indexes → FK constraints → `created_at`/`updated_at` → soft-delete flag if needed → archival plan.

**NoSQL:** query-first (design for access patterns) → embed vs reference → planned denormalization → indexes for common queries → document size limits → eventual consistency.

## 3. Output

Produce, in this order: **ERD** (ASCII), **table definitions**, **relationships/FKs**, **indexes with rationale**, **up + down migrations**, **optimization notes** (perf, scaling, integrity).

```sql
-- users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  name  VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMP
);
CREATE INDEX idx_users_email ON users(email);

ALTER TABLE posts
  ADD CONSTRAINT fk_posts_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
```

Always ship migrations inside `BEGIN; … COMMIT;` with a matching rollback (`DROP TABLE …`).

MongoDB: embed for read-together data; reference for large/independent; `createIndex({ field: 1 })`, compound and text indexes for the actual queries.

## Best Practices
- **Naming:** snake_case, plural tables, descriptive FKs (`user_id`), prefix indexes `idx_`, constraints `fk_`/`uk_`/`ck_`.
- **Types:** right-size (INT vs BIGINT, VARCHAR vs TEXT), ENUM for fixed sets, JSONB for flexible attrs, proper date/time types.
- **Indexes:** index FKs and WHERE columns, composite for multi-column queries, consider covering indexes, drop unused ones.
- **Relationships:** FKs always (relational), cascade where appropriate, soft deletes for audit, junction tables for N:M.
- **Performance:** denormalize read-heavy, partition large tables, materialized views for complex queries, read replicas, archival plan.

## Quality Bar
Normalized (unless deliberately not), all constraints present, appropriate indexes, correct types, timestamps, clear relationships, migrations with rollback, consistent naming, documented, scalability considered. Production-ready.
