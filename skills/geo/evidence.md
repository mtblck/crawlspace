# What the evidence says about GEO

Read on 2026-12-25. Grades:

- **Documented:** the operator's own documentation says so.
- **Tested:** a controlled experiment, often on a simulated answer engine.
- **Observed:** a correlation in real data; the cause isn't shown.
- **Judgement:** sensible, unproven.

## Works, or is required

| Claim | Grade | Source and limits |
| --- | --- | --- |
| Google's AI Overviews and AI Mode use pages that are indexed and eligible for a snippet. Nothing extra is needed. | Documented | [Google's guide to generative AI features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) (updated 2026-12-02), which calls this work "still SEO". |
| `nosnippet` and `max-snippet` can stop a page's text feeding those features; a Search Console setting excludes a whole property. Neither affects model training. | Documented | [Google's generative AI controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls), [the Search Console control](https://support.google.com/webmasters/answer/16908024). Included is the default. |
| `noarchive` keeps a page out of Copilot answers; `nocache` limits them to its URL, title and snippet; with both, `nocache` applies. | Documented | [Bing's announcement](https://blogs.bing.com/webmaster/september-2023/Announcing-new-options-for-webmasters-to-control-usage-of-their-content-in-Bing-Chat). |
| Blocking `OAI-SearchBot` removes a site from ChatGPT search answers. `ChatGPT-User` and `Perplexity-User` may ignore robots.txt, because a person asked. Anthropic says all its bots follow it. | Documented | [OpenAI](https://developers.openai.com/api/docs/bots), [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers), [Anthropic](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). |
| Google's AI features look for content with first-hand or expert insight rather than common knowledge. | Documented | Google's guide, above. |
| A title and a passage that match the question go with more citations: roughly 14% to 16% more per standard deviation. | Observed | [What Drives AI Citations?](https://arxiv.org/abs/2610.15033): 143,249 answers from ChatGPT, Gemini and Perplexity, comparing pages within one site. Page features explain only about 3% of the difference between a site's pages. |
| Staying on topic, prices, recent dates, specs, evidence, depth and a confident tone make a source more likely to be cited first. | Tested | [What Gets Cited](https://arxiv.org/abs/2605.25517): 252,000 trials on six models. Simulated: two invented product reviews at a time, no live search, brands hidden. |
| Adding quotations, statistics and cited sources raises a page's share of an answer (up to about 40%). Keyword stuffing doesn't help. | Tested | [GEO](https://arxiv.org/abs/2311.09735), the 2023 paper that named the field. GPT-3.5 over five Google results; the engines have changed since. |
| AI crawlers don't run JavaScript, and about a third of ChatGPT's and Claude's fetches hit a 404 (Googlebot: 8%). | Observed | [Vercel](https://vercel.com/blog/the-rise-of-the-ai-crawler), December 2024, across its own network. |
| Longer pages with more headings, definitions, numbers and comparisons contribute more to an answer once cited. | Observed | [Citation Selection to Absorption](https://arxiv.org/abs/2604.25707): 602 prompts, descriptive only. Length may stand in for depth. |

## Doesn't work, or isn't shown to

| Claim you'll hear | What the evidence says |
| --- | --- |
| Add `llms.txt` to get cited | Google Search ignores it (documented, Google's guide). No major AI search product says it uses it for citations. |
| Add schema to get cited | Google: not required, no special markup. [Ahrefs](https://ahrefs.com/blog/schema-ai-citations/) tracked 1,885 pages that added JSON-LD against matched controls: no measurable gain in AI Mode or ChatGPT, and 4.6% fewer AI Overview citations. Those pages were already well cited, so it doesn't cover pages AI systems don't see yet. Schema is still worth having for rich results. |
| Split content into small chunks for AI | Google: no requirement. |
| Add FAQ blocks, summary boxes, author boxes | They look helpful when comparing different sites. Within one site the effect disappears (What Drives AI Citations?). |
| Rewrite in an "AI-friendly" style | Google: not needed. Formatting alone had little or no effect in What Gets Cited. |
| Get mentioned everywhere | Google says seeking inauthentic mentions doesn't help as much as it might seem, and its spam systems apply. |
| Your rank in ChatGPT is 3 | [SparkToro](https://searchengineland.com/ai-recommendation-lists-rarely-repeat-study-468076): nearly 3,000 runs of 12 prompts gave the same list twice in under 1 in 100. How often a brand appears over many runs is steadier; its position isn't. |

## Reading the numbers

- **Citations drift on their own.** Two weeks on, 22% to 47% of the cited pages were
  still cited, depending on the engine; after ten weeks, 0% to 29% (What Drives AI
  Citations?).
- **Ranking in Google isn't the same thing.** Only about 3% of the pages ChatGPT
  retrieved were in Google's or Bing's top results in that study.
- **Bing's report** is [sampled, and citation share is observational](https://blogs.bing.com/search/June-2026/New-AI-Visibility-Insights-in-Bing-Webmaster-Tools-Intents-Topics-Citation-Share-Compare).
  Don't average it across queries. Query and page totals won't match.
- **Search Console's report** [covers AI Overviews and AI Mode](https://support.google.com/webmasters/answer/16984139),
  not the Gemini app, and has no queries. Its data is also in the normal Performance
  report, so don't add the two.
- **Assistant visits** are undercounted: apps and copied links often send no
  referrer. ChatGPT adds `utm_source=chatgpt.com` to its citation links.

An arXiv paper isn't necessarily peer reviewed, and some of this research comes from
companies that sell SEO or GEO tools. Give an independent replication more weight than any one figure here.
