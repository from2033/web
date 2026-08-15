---
name: generate-5656ai-seo-article
description: Generate, review, validate, and publish production-ready Chinese SEO guides for web.5656ai.com. Use when Codex creates or revises articles about website construction, custom business systems, software pricing, project delivery, or outsourcing risk; processes the 5656AI article queue; audits existing guide quality; or prepares a guide for Baidu indexing.
---

# Generate 5656AI SEO Article

Create one useful answer to one real search question. Treat the article as professional guidance, not as a keyword container or disguised advertisement.

## Required reading

Before writing or reviewing an article, read:

- [production-standard.md](references/production-standard.md) for content, evidence, SEO, linking, scoring, and stop conditions.
- [topic-strategy.md](references/topic-strategy.md) before selecting or expanding a topic.
- [article-schema.json](references/article-schema.json) before creating an article JSON file.

## Workflow

1. Run `node scripts/guides/next-topic.mjs` and select only the returned pending topic. Process at most one topic per run.
2. Identify the primary query, audience, decision stage, and answer the reader needs. Do not change the topic merely to make writing easier.
3. Research only when a claim is time-sensitive, legal, financial, security-related, standards-based, or otherwise uncertain. Prefer primary or official sources. Record every material source in `sources`.
4. Write the article JSON to `content/guides/drafts/<slug>.json`. Follow the schema exactly.
5. Put the direct answer in `directAnswer`. Make every section add a distinct decision, method, checklist, example, or boundary. Do not pad length.
6. Add two or three genuinely related internal article slugs. Never add an internal link only for SEO.
7. Complete `qa.checks` only after reviewing the finished article. Never claim a check passed when it did not.
8. Run `node scripts/guides/validate-article.mjs content/guides/drafts/<slug>.json`. Fix every error. A numerical score cannot override a stop condition.
9. Run `node scripts/guides/publish-article.mjs content/guides/drafts/<slug>.json`. The publisher validates again, updates the public catalog and topic state, and preserves the source article.
10. Run the full project tests and build. Submit the new public URL to Baidu only after the deployment succeeds.

## Editorial rules

- Write in clear simplified Chinese for Chinese small-business owners and project decision-makers.
- Use concrete boundaries, examples, checklists, comparison methods, and acceptance criteria.
- Separate verified facts from practical judgment. Label estimates and examples as estimates or examples.
- Never invent customers, projects, prices, rankings, policies, statistics, quotations, or test results.
- Never promise rankings, inclusion dates, delivery dates, or capabilities that have not been verified.
- Keep 5656AI promotion limited to one restrained end-of-article action. The article must remain useful if that action is removed.
- Do not add a guides link to the website homepage. The homepage must continue to open the order flow directly.

## Stop conditions

Do not publish when:

- The direct answer is vague, delayed, or does not match the primary query.
- The article substantially repeats an existing guide.
- A factual claim lacks support or cannot be verified.
- The article relies on fabricated examples, numbers, authority, or outcomes.
- Sections repeat the introduction using different wording.
- Keywords are unnaturally repeated.
- Metadata, canonical slug, dates, sources, QA checks, or internal links are invalid.
- The validator score is below 85 or any required quality check is missing.
- Tests or the production build fail.

## Batch behavior

Validate and publish one pilot article before processing a new cluster. Keep daily automation to one article. If no pending topic passes the standard, publish nothing and record the reason instead of filling the schedule.
