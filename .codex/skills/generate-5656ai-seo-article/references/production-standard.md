# 5656AI SEO article production standard

## 1. Reader value

- Answer one primary search query and one intent.
- Put a useful direct answer before the first long section.
- Give the reader a decision method, checklist, calculation framework, example, or acceptance boundary.
- Prefer specific operational guidance over broad industry introductions.
- Make every section non-overlapping.

## 2. Content structure

Each article must contain:

- One natural title that accurately states the problem.
- One 70–120 Chinese-character description.
- One primary query and three to six supporting keywords.
- One direct answer of 80–220 Chinese characters.
- Three to five key takeaways.
- Five to eight sections, each with at least one substantial paragraph.
- At least two sections with a checklist or ordered points.
- Three to five FAQ items that answer adjacent long-tail questions.
- A short closing action that returns readers to the service homepage without adding a homepage-to-guides link.

Recommended body length is 1,500–3,000 Chinese characters. This is an internal range, not a Baidu ranking rule. Do not pad an answer to reach it.

## 3. Evidence and accuracy

- Use primary or official sources for laws, policies, platform rules, security standards, prices, current product behavior, and changing technical facts.
- Store source title, URL, publisher, and access date in `sources`.
- Do not cite a source that does not directly support the associated claim.
- Treat uncited cost ranges, schedules, and scenarios as examples and label them accordingly.
- Never invent customer cases or imply that a hypothetical project was delivered by 5656AI.

## 4. Originality

- Compare the draft against every published and draft guide.
- Reject duplicate titles, identical section structures, reused openings, and paragraph-level paraphrases.
- Two articles may discuss the same broad subject only when their primary queries and intended decisions differ.
- Avoid city-name, industry-name, or software-name substitution pages.

## 5. SEO and page rules

- Keep the primary query natural in the title, description, direct answer, and at most one section heading.
- Do not repeat a keyword merely to increase frequency.
- Use a stable lowercase ASCII slug with hyphens.
- Set canonical to the article URL.
- Keep Article structured data, publication date, modification date, author, publisher, and keywords aligned with visible content.
- Link to two or three relevant guides when available. Do not create circular boilerplate link blocks.
- Add public articles to the sitemap only after publication.
- Never expose drafts, queue data, QA notes, or internal source files as public routes.

## 6. Conversion boundary

- The article must educate first.
- Use one compact action near the end: return to the service homepage to submit a real requirement.
- Do not insert repeated buttons, fake urgency, rankings, testimonials, or guaranteed outcomes.
- Do not add the guide library to the homepage; homepage calls to action continue to the order workflow.

## 7. Quality score

The deterministic validator produces a maximum of 100:

| Dimension | Points |
|---|---:|
| Required structure and metadata | 20 |
| Search-intent match | 20 |
| Actionable depth | 20 |
| Originality and non-repetition | 15 |
| Accuracy and evidence discipline | 15 |
| Readability and internal links | 10 |

Publishing requires at least 85 points and all required checks:

- `intent_match`
- `actionable_depth`
- `original_value`
- `factual_integrity`
- `natural_language`
- `internal_link_relevance`
- `conversion_restraint`

The score is a gate, not proof of quality. Any stop condition blocks publication regardless of score.

## 8. Review and release

- Generate at most one article per scheduled run.
- Run article validation, library audit, project tests, and production build.
- Deploy with an immutable release and retain the previous release for rollback.
- Verify the public article, canonical, structured data, sitemap entry, and homepage order behavior.
- Submit the final URL to Baidu only after it is publicly reachable.
