/** What site-kit needs to know about this site. Its pages are listed in src/pages.json. */
export default {
  slug: 'crawlspace',
  title: 'Crawlspace',
  repo: 'mtblck/crawlspace',
  description:
    'A Claude Code plugin that audits a site’s SEO against the HTML its server actually sends and the code that sends it, with graded findings, a launch checklist, previews of how shared links unfurl, a check on whether AI answers cite the site, and fixes on request.',
  stars: { min: 1 },
  themes: ['dark'],
  fonts: [
    { pkg: '@fontsource-variable/space-grotesk', css: 'index.css' },
    { pkg: '@fontsource/space-mono', css: '400.css' },
    { pkg: '@fontsource/space-mono', css: '700.css' },
  ],
}
