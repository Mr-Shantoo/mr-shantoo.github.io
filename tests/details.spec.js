import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { isText } from '../src/content/guards.mjs';

const site = JSON.parse(readFileSync(new URL('../src/content/site.json', import.meta.url), 'utf8'));
const entries = site.sections.filter(section => ['research', 'projects'].includes(section.type)).flatMap(section => section.items.filter(item => item.detail?.enabled).map(item => ({ group: section.type, item, url: `/${section.type}/${item.slug}/` })));
const expectHeadings = entry => ['problem', 'approach', 'blueprint', 'evidence', 'limits', 'contribution'].filter(key => key === 'blueprint' ? entry.item.detail.flow?.length || entry.item.detail.flowGroups?.length : isText(entry.item.detail[key]));

for (const width of [375, 768, 1280, 1672]) {
  for (const entry of entries) {
    test(`${entry.item.slug}: themes, AA, content and layout at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => localStorage.setItem('theme-mode', 'day'));
      const external = [];
      page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4321') && !request.url().startsWith('data:')) external.push(request.url()); });
      const response = await page.goto(entry.url);
      expect(response.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      const boxes = () => page.locator('.detail-page, .detail-back, .detail-header, h1, .detail-kind, .detail-meta, .detail-section, h2, .flow-steps, .flow-steps li, .detail-pagination, .site-footer').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
      const before = await boxes();
      for (const theme of ['day', 'night']) {
        if (theme === 'night') await page.locator('.theme-toggle').click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).toHaveText(entry.item.title);
        await expect(page.locator('.hero')).toHaveCount(0);
        await expect(page.locator('body')).not.toContainText('TODO(shanto)');
        await expect(page.locator('[data-cv-link]')).toHaveCount(1);
        await expect(page.locator('[data-cv-link]')).toHaveAttribute('href', '/cv.pdf');
        await expect(page.locator('main .local-figure')).toHaveCount(1);
        const preview = page.locator('main .local-figure img');
        await expect(preview).toHaveAttribute('alt', entry.item.detail.preview.alt);
        await preview.scrollIntoViewIfNeeded();
        await expect.poll(() => preview.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
        const headings = expectHeadings(entry);
        expect(await page.locator('.detail-section').evaluateAll(elements => elements.map(el => el.dataset.section))).toEqual(headings);
        for (const key of headings) {
          const heading = page.locator(`[data-section="${key}"] h2`);
          await expect(heading.locator(`.l-${theme}`)).toBeVisible();
          await expect(heading.locator(`.l-${theme}`)).toHaveText(site.detailLabels.headings[key][theme]);
          await expect(heading.locator(`.l-${theme === 'day' ? 'night' : 'day'}`)).toBeHidden();
        }
        await expect(page.locator('.detail-back .l-' + theme)).toHaveText(site.detailLabels[entry.group === 'research' ? 'backResearch' : 'backProjects'][theme]);
        const number = site.sections.find(section => section.type === entry.group).items.indexOf(entry.item) + 1;
        const header = `${site.detailLabels[entry.group].day} ${String(number).padStart(2, '0')}`;
        await expect(page.locator(`.detail-kind .l-${theme}`)).toHaveText(header);
        if (isText(entry.item.detail.status)) await expect(page.locator('.detail-header .status-pill')).toHaveText(entry.item.detail.status);
        else await expect(page.locator('.detail-header .status-pill')).toHaveCount(0);
        if (entry.group === 'research') await expect(page.locator('.detail-meta')).toContainText(site.detailLabels.privateSource);
        else await expect(page.locator('.detail-meta a')).toHaveAttribute('href', entry.item.detail.source.url);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        expect(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, failure: n.failureSummary })) }))).toEqual([]);
        await page.evaluate(() => scrollTo(0, 0));
        if (width === 375 || width === 1280) await page.screenshot({ path: `.verification/details/${entry.item.slug}-${width}-${theme}.png`, fullPage: true });
      }
      expect(await boxes()).toEqual(before);
      expect(external).toEqual([]);
      await expect(page).toHaveTitle(`${entry.item.title} | ${site.meta.title}`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', entry.item.detail.problem);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://mr-shantoo.github.io${entry.url}`);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `https://mr-shantoo.github.io${entry.url}`);
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    });
  }
}

test('home links, back links and previous/next links connect the enabled pages', async ({ page }) => {
  for (const entry of entries) {
    await page.goto('/');
    await page.locator(`main a[href="${entry.url}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${entry.url}$`));
    const peers = entries.filter(other => other.group === entry.group);
    const index = peers.indexOf(entry);
    for (const [selector, peer] of [['.detail-previous', peers[index - 1]], ['.detail-next', peers[index + 1]]]) {
      if (peer) {
        await expect(page.locator(selector)).toHaveAttribute('href', peer.url);
        await page.locator(selector).click();
        await expect(page.locator('h1')).toHaveText(peer.item.title);
        await page.goto(entry.url);
      } else await expect(page.locator(selector)).toHaveCount(0);
    }
    await page.getByRole('link', { name: 'Back to top' }).click();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.locator('.detail-back').click();
    await expect(page).toHaveURL(new RegExp(`/#${entry.group}$`));
  }
});

for (const width of [375, 1280]) {
  test(`detail nav reaches each home section and retains the theme at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { if (!localStorage.getItem('theme-mode')) localStorage.setItem('theme-mode', 'day'); });
    await page.goto('/projects/shesafe/');
    await page.locator('.theme-toggle').click();
    await page.locator('.detail-next').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
    for (const section of site.sections) {
      await page.goto('/projects/uniconnect/');
      if (width < 1100) await page.getByRole('button', { name: 'Menu', exact: true }).click();
      const link = page.locator(`#primary-nav a[href="/#${section.id}"]`);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/#${section.id}$`));
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
      const top = await page.locator(`#${section.id}`).evaluate(el => el.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(1000);
      expect(top).toBeGreaterThanOrEqual(await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().bottom));
    }
  });
}

test('disabled route, themed 404, robots, sitemap and Person schema', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="paddy-rice-yield"]')).toHaveCount(0);
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(schema).toEqual({ '@context': 'https://schema.org', '@type': 'Person', name: 'Md. Mine Uddin', url: 'https://mr-shantoo.github.io', alumniOf: 'United International University', sameAs: ['https://www.linkedin.com/in/md-mine-uddin/', 'https://github.com/Mr-Shantoo'] });
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const urls = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  expect(urls.sort()).toEqual(['https://mr-shantoo.github.io/', ...entries.map(entry => `https://mr-shantoo.github.io${entry.url}`)].sort());
  expect((await (await request.get('/robots.txt')).text())).toContain('Sitemap: https://mr-shantoo.github.io/sitemap.xml');
  expect((await request.get('/research/paddy-rice-yield/')).status()).toBe(404);
  for (const item of site.sections.find(section => section.type === 'research').items) {
    expect((await request.get(`/research/${item.slug}/`)).status()).toBe(404);
  }
  await page.goto('/404.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText(site.notFound.title);
  const before = await page.locator('main').boundingBox();
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /day|night/);
  expect(await page.locator('main').boundingBox()).toEqual(before);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await page.getByRole('link', { name: site.notFound.home }).click();
  await expect(page.locator('h1')).toHaveText(site.hero.heading);
});
