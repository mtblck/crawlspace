# seo-check: http://localhost:4301/

Technical score **55/100** (this run's checks only; not a ranking prediction) · 0 P1 · 39 P2 · 44 P3
7 pages · 7 sitemap URLs · 0 internal links checked · rendered with Playwright Chromium · local build: host, https and www checks skipped

## Findings

- **P2** `crawl.no-links` The home page has no internal <a href> links in its served HTML, so crawlers that don't run JavaScript can't reach any other page from it. (http://localhost:4301/)
- **P2** `description.missing` No meta description. (http://localhost:4301/)
- **P2** `description.missing` No meta description. (http://localhost:4301/features)
- **P2** `description.missing` No meta description. (http://localhost:4301/pricing)
- **P2** `description.missing` No meta description. (http://localhost:4301/blog)
- **P2** `description.missing` No meta description. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P2** `description.missing` No meta description. (http://localhost:4301/about)
- **P2** `description.missing` No meta description. (http://localhost:4301/app)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/features)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/pricing)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/blog)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/about)
- **P2** `html.lang` No lang attribute on <html>. (http://localhost:4301/app)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 202. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 192. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/features)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 177. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/pricing)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 164. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/blog)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 208. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 178. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/about)
- **P2** `render.content-js-only` The raw HTML has 0 words; the rendered page has 202. Google renders later, but AI crawlers and link previews do not run JavaScript and see an empty shell. Prerender or server-render public pages. (http://localhost:4301/app)
- **P2** `sitemap.redirect` Sitemap lists a URL that redirects (302 → http://localhost:4301/login); list the final URL. (http://localhost:4301/app)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/features)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/pricing)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/blog)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/about)
- **P2** `social.description` No og:description and no meta description: shared links show no summary. (http://localhost:4301/app)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/features)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/pricing)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/blog)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/about)
- **P2** `social.image-svg` og:image is an SVG; Facebook, X, LinkedIn and Slack do not show SVG previews. Use a PNG or JPEG. (http://localhost:4301/app)
- **P2** `soft-404` A made-up URL returns 200 with title "Harbor" instead of 404. Unknown URLs become indexable duplicates (typical SPA fallback); return a real 404 or noindex the not-found view. (http://localhost:4301/seo-check-h92mqg6f)
- **P2** `title.duplicate` 7 pages share the title "Harbor": http://localhost:4301/, http://localhost:4301/features, http://localhost:4301/pricing, http://localhost:4301/blog …. (http://localhost:4301/)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/features)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/pricing)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/blog)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/about)
- **P3** `canonical.other` Canonicalised to another page: http://localhost:4301/. Fine for duplicates; wrong for a page that should rank. (http://localhost:4301/app)
- **P3** `icons.apple-touch` No apple-touch-icon (180×180 PNG) for iOS home screens and iMessage link previews. (http://localhost:4301/)
- **P3** `icons.theme-color` No <meta name="theme-color">; mobile browser bars and some link previews (Discord) use it for the accent colour. (http://localhost:4301/)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/features)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/pricing)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/blog)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/about)
- **P3** `img.dimensions` 1 image(s) without width and height (layout shift). (http://localhost:4301/app)
- **P3** `sitemap.lastmod-uniform` Every <lastmod> is 2026-11-18: a build-time stamp, not real change dates, so search engines learn to ignore it. (http://localhost:4301/sitemap.xml)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/features)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/pricing)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/blog)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/about)
- **P3** `social.image-alt` No og:image:alt (or twitter:image:alt) for screen-reader users of the preview. (http://localhost:4301/app)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/features)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/pricing)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/blog)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/about)
- **P3** `social.twitter-card` No twitter:card; X shows at most a small card. Use summary_large_image for a full-width image. (http://localhost:4301/app)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Harbor: a calm read-it-later app for links, notes and files"; non-rendering crawlers see the first. (http://localhost:4301/)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Features: save, read, highlight and search | Harbor"; non-rendering crawlers see the first. (http://localhost:4301/features)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Pricing: free for 500 saves, $4 a month for unlimited | Harbor"; non-rendering crawlers see the first. (http://localhost:4301/pricing)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Blog: reading, saving and keeping what matters | Harbor"; non-rendering crawlers see the first. (http://localhost:4301/blog)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Read it later, without the guilt | Harbor"; non-rendering crawlers see the first. (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "About Harbor | Harbor"; non-rendering crawlers see the first. (http://localhost:4301/about)
- **P3** `title.changes` JavaScript changes the title from "Harbor" to "Harbor: a calm read-it-later app for links, notes and files"; non-rendering crawlers see the first. (http://localhost:4301/app)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/features)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/pricing)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/blog)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/blog/read-it-later-without-the-guilt)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/about)
- **P3** `title.short` Title is only 6 characters: "Harbor". (http://localhost:4301/app)

Link graph: 1 pages reached from the home page, deepest 0 clicks, 6 sitemap URL(s) not linked from any reached page.

## Crawler access to /

| Crawler | Kind | Allowed | Rule |
| --- | --- | --- | --- |
| Googlebot | search | yes | (no matching rule) |
| Bingbot | search | yes | (no matching rule) |
| Applebot | search | yes | (no matching rule) |
| DuckDuckBot | search | yes | (no matching rule) |
| YandexBot | search | yes | (no matching rule) |
| OAI-SearchBot | ai-search | yes | (no matching rule) |
| ChatGPT-User | ai-user | yes | (no matching rule) |
| Claude-SearchBot | ai-search | yes | (no matching rule) |
| Claude-User | ai-user | yes | (no matching rule) |
| PerplexityBot | ai-search | yes | (no matching rule) |
| Perplexity-User | ai-user | yes | (no matching rule) |
| DuckAssistBot | ai-search | yes | (no matching rule) |
| MistralAI-User | ai-user | yes | (no matching rule) |
| GPTBot | ai-training | yes | (no matching rule) |
| ClaudeBot | ai-training | yes | (no matching rule) |
| CCBot | ai-training | yes | (no matching rule) |
| Meta-ExternalAgent | ai-training | yes | (no matching rule) |
| Bytespider | ai-training | yes | (no matching rule) |
| Amazonbot | ai-training | yes | (no matching rule) |
| Google-Extended | control-token | yes | (no matching rule) |
| Applebot-Extended | control-token | yes | (no matching rule) |

Icons: favicon http://localhost:4301/favicon.svg (200, any×any) · apple-touch-icon no · manifest no · theme-color none

robots.txt: 200 · Sitemap lines: http://localhost:4301/sitemap.xml · llms.txt: absent (optional; not graded)

## Pages

| URL | Status | Title | Words raw / rendered | Canonical | Schema |
| --- | --- | --- | --- | --- | --- |
| http://localhost:4301/ | 200 | Harbor | 0 / 202 | self | — |
| http://localhost:4301/features | 200 | Harbor | 0 / 192 | http://localhost:4301/ | — |
| http://localhost:4301/pricing | 200 | Harbor | 0 / 177 | http://localhost:4301/ | — |
| http://localhost:4301/blog | 200 | Harbor | 0 / 164 | http://localhost:4301/ | — |
| http://localhost:4301/blog/read-it-later-without-the-guilt | 200 | Harbor | 0 / 208 | http://localhost:4301/ | — |
| http://localhost:4301/about | 200 | Harbor | 0 / 178 | http://localhost:4301/ | — |
| http://localhost:4301/app | 200 (1 redirect) | Harbor | 0 / 202 | http://localhost:4301/ | — |

## Social cards (served HTML)

| URL | Card title | Description | Image | twitter:card |
| --- | --- | --- | --- | --- |
| http://localhost:4301/ | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/features | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/pricing | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/blog | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/blog/read-it-later-without-the-guilt | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/about | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
| http://localhost:4301/app | Harbor | — | http://localhost:4301/logo.svg (null×null) | — |
