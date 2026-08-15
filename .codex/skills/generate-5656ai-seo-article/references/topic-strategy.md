# Topic strategy

## Audience

Write for Chinese small-business owners, department managers, founders, and project owners who are deciding whether and how to build a website or internal business system.

## Topic clusters

1. Website planning: requirements, information architecture, content, mobile experience, redesign, migration.
2. Custom systems: CRM, OA approval, booking, production tracking, permissions, data migration.
3. Cost and schedule: scope breakdown, estimation, hidden costs, change control, maintenance.
4. Outsourcing and delivery: supplier comparison, contracts, source ownership, acceptance, deployment, handover.
5. Decision comparisons: template versus custom, prototype versus production, website versus mini program, SaaS versus custom development.

## Selection rules

- Prefer a concrete query a buyer may enter into Baidu.
- Prefer high-intent problems that can be answered without invented market data.
- Avoid topics already covered by a published article with the same decision outcome.
- Build clusters gradually: publish one pillar article, then distinct supporting questions.
- Do not manufacture location pages or near-duplicate industry pages.

## Topic record

Each queued topic must define:

- `id`: stable identifier.
- `slug`: stable public slug.
- `primaryQuery`: exact target question.
- `intent`: informational, comparison, commercial investigation, or implementation.
- `audience`: the person making the decision.
- `cluster`: one of the approved clusters.
- `angle`: the unique decision or deliverable promised.
- `status`: pending, claimed, published, rejected, or needs_review.
- `publishedAt`: null until publication.

The automation may claim only `pending` topics. Failed quality review returns the topic to `needs_review`; it must not silently select a different topic in the same run.
