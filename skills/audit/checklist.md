# SEO audit checklist

One section per subagent in step 3 of the audit. Each item says what to check and,
where it isn't obvious, why. Sources are Google Search Central
(developers.google.com/search/docs) unless noted; when a claim here and the current
Google documentation disagree, the documentation wins and the disagreement is worth
a line in the report.

## 1. Crawl and index

- **robots.txt** is at the root, returns 200 as `text/plain` (not the SPA's
  `index.html`), doesn't block pages that should rank or the CSS/JS needed to
  render them, and lists the sitemap. A 5xx robots.txt makes Google stop crawling
  the whole site; a 404 means "allow everything".
- robots.txt controls **crawling**, not indexing. A blocked URL can still be
  indexed from links, without content. To keep a page out of results, allow
  crawling and send `noindex` (meta tag or `X-Robots-Tag` header).
- **noindex** only on routes classified `public-noindex` or `private`. Check the
  raw HTML, the rendered HTML and the response headers; a noindex added by
  JavaScript may or may not be seen, and one removed by JavaScript isn't.
- **Status codes:** public pages answer 200 directly. Unknown URLs answer 404 (or
  410), not 200 with an empty app shell (a soft 404: the classic SPA fallback
  problem; on Vercel, a catch-all rewrite to `index.html` causes it). Fix with a
  real 404 for unknown paths, or at least `noindex` on the not-found view.
- **Redirects:** permanent moves are 301/308, one hop. No chains, no loops, no
  302s for permanent moves. http → https and one host (apex or www) for the
  whole site.
- **Sitemap:** XML, at most 50,000 URLs and 50 MB per file (use a sitemap index
  beyond that), only canonical, indexable, 200 URLs on the site's own host and
  protocol, absolute URLs. `<lastmod>` is the real last content change; one build
  timestamp on every URL teaches Google to ignore it. `<priority>` and
  `<changefreq>` are ignored by Google.
- **Every `public-index` route** is in the sitemap and linked from at least one
  other page (no orphans), and no more than three clicks from the home page
  (`--crawl` measures both). Every sitemap URL maps to a real route.
- **URLs** are lowercase, hyphenated, short and readable, without session or
  tracking parameters, with one trailing-slash style, and internal links use
  https.
- **Parameters and facets** (filters, sorts, tracking params) don't create
  crawlable duplicate URLs, or they canonicalise to the clean URL.

## 2. Metadata, canonicals and social cards

- **Title:** present, unique per page, describes the page (primary topic first,
  site name last), roughly 30–60 characters so it isn't cut off. Titles that are
  boilerplate, duplicated or stuffed get rewritten by Google.
- **Meta description:** unique per page, a real summary with a reason to click,
  roughly 70–160 characters. Not a ranking factor, but it is often the snippet.
- **Canonical:** one absolute `rel=canonical` per page, self-referencing on
  unique pages, pointing at a 200, indexable URL. Same host, protocol and
  trailing-slash style as the sitemap and internal links. Never canonicalise
  every page to the home page, or page 2 of a list to page 1.
- **`<html lang>`** set to the page language; `<meta charset>` first in `<head>`;
  a viewport meta tag (mobile-first indexing uses the mobile page).
- **Headings:** one `<h1>` that matches the title's topic; headings in order, used
  for structure, not styling.
- **Open Graph and Twitter cards** (`og:title`, `og:description`, absolute
  `og:image` at 1200×630, `twitter:card`): not ranking signals, but they decide
  how shared links look, and link-preview scrapers never run JavaScript. The
  checker's `social.*` findings cover them; hand anything deeper (previews,
  per-page images, fixes) to the `social` skill.
- **International sites:** `hreflang` with valid codes (`en-GB`, not `en-UK`),
  a self-reference on every page, return links from every alternate (a one-way
  pair is ignored), consistent with canonicals (each locale canonicalises to
  itself), optional `x-default`.

## 3. Rendering and links

- **Raw vs rendered HTML** for each `public-index` template (the checker's
  `render.*`, `*.js-only` and `links.js-only` findings). Googlebot renders
  JavaScript, but later and not always fully; Bing renders less; AI crawlers and
  link previews generally don't render at all. Pages that must rank should have
  their title, description, canonical, main content and links in the served HTML:
  prerender or server-render them.
- **Links are `<a href>`** with real URLs, not click handlers or `href="#"`.
  Descriptive anchor text, not "click here". No broken internal links; link to
  final URLs, not redirects.
- **Important pages within about three clicks** of the home page, and linked
  from related pages, not only from navigation.
- **Images:** `alt` text that describes the image (empty `alt=""` for decorative
  ones), `width` and `height` (or aspect-ratio) to avoid layout shift, modern
  formats, lazy loading below the fold only, descriptive file names.
- **No mixed content** on https pages.

## 4. Structured data

Hand anything deeper to the `schema` skill. Here: is there JSON-LD, does it parse,
is it in the served HTML (not only injected later), does it describe what is
visible on the page, and is the page type eligible for a rich result it doesn't
use yet? `Organization` or `Person` and `WebSite` on the home page are the
baseline for almost every site.

## 5. Content and E-E-A-T

Judgement, so say it's judgement and give the reason.

- **Search intent:** for the query each `public-index` page should win, does the
  page type match what ranks (a tool, a guide, a list, a product page)? A page
  that answers a different question won't rank however well it's tagged.
- **Substance:** the page says something specific that isn't on a hundred other
  pages: first-hand experience, real examples, numbers, screenshots, decisions.
  Thin pages (a heading and a sentence), near-duplicates and boilerplate-only
  pages hold the site back.
- **Who is behind it:** an about page, a named author or maker with a reason to be
  trusted, contact details, dates on time-sensitive content. For a portfolio,
  the case studies themselves are the evidence.
- **Freshness** where it matters: outdated facts, dead projects presented as live,
  copyright years and "latest" claims.
- **Cannibalisation:** two pages competing for the same query; merge or
  differentiate them. The `keywords` skill maps one query per page and finds
  these, and the gaps no page answers.
- **Refresh:** pages with no real change in 12 months (sitemap `lastmod`, visible
  dates, git history) get reviewed: update, merge or retire with a redirect.

## 6. Performance and mobile

Core Web Vitals at the 75th percentile: **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1**.
Use field data (`scripts/field-cwv.mjs`: CrUX via PageSpeed Insights, or
Search Console's Core Web Vitals report) when the site has enough traffic;
otherwise Lighthouse lab numbers, labelled as lab. The checker's
`img.*` findings cover the usual image causes: a lazy-loaded first image
(`img.lcp-lazy`, often the LCP element), images over 200 KB, large JPEG/PNG where
WebP or AVIF would do, and wide images with no `srcset`. Hand causes to
the `pr-review:performance` skill. Mobile: responsive layout, readable text without
zoom, tap targets big enough to hit (Lighthouse flags under 48×48 CSS px;
WCAG 2.2's minimum is 24×24), no horizontal scroll, same content
as desktop.

## 7. AI search

Hand access questions to the `ai-search` skill, and whether AI answers cite the site to
the `geo` skill. Here: the crawler-access table from
the checker (are search engines allowed; are AI search crawlers allowed or blocked
on purpose), pages indexed but kept out of AI answers (`ai.nosnippet`,
`ai.copilot-noarchive`, `ai.copilot-nocache`), whether main content is in the served HTML, and whether the site
states plainly who it is and what it does on the home and about pages.

## By site type

- **Portfolio / personal site:** a `Person` entity with `sameAs` links to
  profiles, one indexable page per significant project with a real description
  (not just an image grid), project pages linked from the home page, titles that
  name the work and the person.
- **SaaS or app:** the marketing pages (home, features, pricing, docs, changelog,
  comparison pages) must be indexable and server-rendered or prerendered; the app
  itself (`/app`, `/dashboard`, auth) is `private` and blocked or noindexed.
  `SoftwareApplication` schema on the product page.
- **Tool pages** (calculators, converters, generators): the page must explain the
  tool in text above or below it, not only render a widget; one page per distinct
  job the tool does, not per parameter.
- **Content / blog:** `Article` or `BlogPosting` with author and dates, author
  pages, categories that aren't thin, internal links between related posts,
  `lastmod` from real edits.
- **Shop / ecommerce:**
  - `Product` markup on every product page with `name`, `image` and an `offers`
    block carrying `price`, `priceCurrency` and `availability` (the checker's
    `schema.product-*` findings). It must match the visible price and stock.
  - Variants: one indexable URL per product, with variants as a `ProductGroup` or
    parameters canonicalised to the main product, unless a variant is searched for
    on its own (a colour, a size people name).
  - Filtered and sorted listing URLs (`?color=`, `?sort=`, faceted paths) aren't in
    the sitemap and are canonicalised or noindexed, so they don't multiply into
    thousands of thin duplicates. Pagination pages are indexable and self-canonical.
  - Out of stock for now: keep the page at 200 with `OutOfStock`. Discontinued
    for good: 301 to the closest replacement or category, or 410 when there is none.
  - Category pages have their own intro copy and link to their products in the
    served HTML. Product copy is the shop's own, not the manufacturer's text that
    every reseller uses.
  - Google Merchant Center (free listings) is in "Set up once" for any shop that
    sells physical goods.
- **Local business:**
  - The same name, address and phone (NAP) everywhere: site footer, contact page,
    `LocalBusiness` markup, Google Business Profile and directories. The checker's
    `local.phone-mismatch` flags several numbers.
  - `LocalBusiness` (or the most specific subtype: `Bakery`, `Dentist` …) with
    `name` and `address`, plus `telephone`, `url` and opening hours
    (`schema.local-*`).
  - One page per real location, with its own address, hours, directions and
    photos, linked from a locations page. No doorway pages for towns the business
    has no presence in.
  - Google Business Profile claimed, verified, in the right primary category, with
    the site's URL and the same hours. Reviews answered.
- **Programmatic pages** (one template filled per city, integration, tool, format
  or keyword; the report's "Template page groups" line):
  - Each page answers its query with data or copy that only it has: real
    numbers, examples, screenshots or reviews for that entity, not the template
    with the name swapped in. The checker compares a sample of each group
    (`programmatic.near-duplicate` when pages are 60%+ alike once the header and
    footer are set aside, `programmatic.thin` under about 200 words of their own).
  - Generate a page only where real demand and real data exist; the sitemap lists
    the pages worth indexing, not every combination (`programmatic.bloat` when
    weak template pages are half the sitemap or more). Noindex or consolidate the
    rest rather than letting Google decide.
  - Template pages are linked from a hub (category or index page) and from each
    other where related, not only from the sitemap; see `/crawlspace:links`.
- **Comparison pages** (`x-vs-y`, `x-alternatives`, `/compare/`):
  - Fair and specific: a table on the criteria buyers actually weigh (price,
    limits, features, integrations, support), what each option is better at,
    including where the competitor wins, and who should pick which.
  - Facts that can be checked, with the date they were checked; competitor
    pricing and features go stale, so give them a review date and keep `lastmod`
    honest.
  - One page per real pairing people search for, not every permutation; an
    `alternatives` page that leads with the product's own answer and lists real
    alternatives with reasons.
  - Title and H1 name both products (or "<product> alternatives"), and the page
    links to the product, pricing and the related comparisons.

## 8. Icons

The checker's `icons.*` findings. A square favicon of at least 48×48 (or SVG),
declared with `<link rel="icon">`, that loads and that robots.txt doesn't block:
Google shows it beside the site in results. Also an `apple-touch-icon` (180×180
PNG, used by iOS and iMessage previews), a web app manifest with `name` and 192
and 512 px icons for installable apps, and `<meta name="theme-color">`. The
`brand-kit` plugin's `icons` skill makes the whole set from the logo.

## 9. Set up once per site

Things no crawl can see. Ask the owner which are done; list the rest in the
report's "What wasn't checked" with the link to do each.

- **Google Search Console:** domain property verified (DNS TXT record), sitemap
  submitted, no manual actions or security issues, Page indexing report reviewed
  for "Crawled - currently not indexed" and "Duplicate, Google chose different
  canonical". search.google.com/search-console
- **Links report** (Search Console → Links): who links to the site and to which
  pages. Search the brand and product names for unlinked mentions and ask for
  the link. No backlink database is used or claimed.
- **Google Business Profile:** only for a business with a physical location or
  service area; same name, address and phone as the site. Skip for online-only
  products and portfolios.
- **Bing Webmaster Tools:** site added (it can import from Search Console),
  sitemap submitted. Bing's index feeds DuckDuckGo, Yahoo, Copilot and several AI
  search products. Its AI Performance report shows which pages and queries Copilot
  cites. bing.com/webmasters
- **Search generative AI control** (Search Console → Settings): set to include the site
  in AI Overviews and AI Mode, unless the owner chose otherwise. Including is the default.
- **IndexNow:** optional; pings Bing, Yandex, Seznam and Naver when pages change
  (not Google). A key file at the root and a request on deploy; Vercel and
  Cloudflare have integrations. Worth it for sites that publish often.
- **Profiles link back:** the site's `Person` or `Organization` JSON-LD
  `sameAs` lists its profiles, and the profiles link to the site. For Mastodon,
  `<link rel="me" href="https://mastodon.example/@name">` on the home page
  verifies the profile link, and `<meta name="fediverse:creator"
  content="@name@mastodon.example">` credits the author on shared links.
- **Analytics** that can tell organic search traffic apart (Vercel Web Analytics
  referrers, GA4, Plausible), so the next audit can measure what changed.
- **Redirects kept** for every URL that ever had traffic when routes change or
  the site moves domain, and the old domain's property kept in Search Console.

