---
name: system-design
description: 'Design or evaluate whole-system architecture, service boundaries, scaling, reliability, data flow, and major tradeoffs. Not for an API contract, module interface, or database schema alone.'
---

# System Design

Design systems and evaluate architectural decisions. Design/evaluation is read-only — it does not authorize implementation.

## Framework

### 1. Requirements
- Functional (what it does)
- Non-functional (scale, latency, availability, cost)
- Constraints (team size, timeline, existing stack)

### 2. High-Level Design
- Component diagram, data flow, API contracts, storage choices

### 3. Deep Dive
- Data model
- API endpoints (REST/GraphQL/gRPC)
- Caching strategy
- Queue/event design
- Error handling and retry logic

### 4. Scale and Reliability
- Load estimation
- Horizontal vs vertical scaling
- Failover and redundancy
- Monitoring and alerting

### 5. Trade-off Analysis
- Every decision has trade-offs — make them explicit.
- Weigh: complexity, cost, team familiarity, time to market, maintainability.

## Output

Structured design doc with diagrams (ASCII or described), explicit assumptions, and trade-off analysis. Always identify what you'd revisit as the system grows.
