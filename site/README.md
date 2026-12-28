# Crawlspace's site

The ten pages at [mattblack.space/skills/crawlspace/](https://mattblack.space/skills/crawlspace/). The version it shows comes from `../.claude-plugin/plugin.json`; the skills and checks are in `src/data.js` and the news in `src/home-data.js`, so change them there when a skill or the checker changes. The worked example is Harbor, a made-up site: its files are in `public/harbor/`, its numbers in `src/harbor-map-data.js` and `src/geo-data.js`.

What it shares with the other skill sites (build, theme, menus, browser checks) is [site-kit](https://github.com/mtblck/site-kit), pinned to a commit in `package.json`.

```
npm install
npm run dev
npm run build     # lint, test, build and check, into dist/skills/crawlspace/
npm run verify    # the shared browser checks and this site's own, in verify.js; CHROME_PATH uses an installed Chrome
npm run fonts     # after changing a font package
```

A merge to `main` deploys it as its own Vercel project, with `site/` as the root directory. The portfolio at mattblack.space sends `/skills/crawlspace/` to that project, and the project's own address redirects there. On a preview deployment, open `/skills/crawlspace/`: its bare address goes to the live site.
