import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { publishable } from '../src/content/guards.mjs';
const content = publishable(JSON.parse(readFileSync(new URL('../src/content/site.json', import.meta.url), 'utf8')));

test('site.json matches the approved content baseline', () => {
  const source = readFileSync(new URL('../src/content/site.json', import.meta.url));
  expect(createHash('sha256').update(source.toString('utf8').replace(/\r\n/g, '\n')).digest('hex')).toBe('2fad1e575dd431f346cf6e7fe15df176c7d18fee600db026f17b7ebe0b2b73c8');
});

for (const width of [375, 1280]) {
  test(`shared research markup supports compact rows at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('theme-mode', 'day'));
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    // Exercise the shared component's compact modifier without changing published content.
    const card = page.locator('.research-card').first();
    await card.evaluate(el => { el.classList.remove('research-panel'); el.classList.add('research-compact-row'); });
    for (const theme of ['day', 'night']) {
      if (theme === 'night') await page.locator('.theme-toggle').click();
      await card.scrollIntoViewIfNeeded();
      const title = await card.locator('.research-title-block').boundingBox();
      const pill = await card.locator('.status-pill').boundingBox();
      const tags = await card.locator('.research-tags').boundingBox();
      if (width < 768) {
        expect(pill.y + pill.height).toBeLessThanOrEqual(title.y);
        expect(title.y + title.height).toBeLessThanOrEqual(tags.y);
      } else {
        expect(title.x + title.width).toBeLessThanOrEqual(pill.x);
        expect(pill.x + pill.width).toBeLessThanOrEqual(tags.x);
        expect(Math.abs(title.y + title.height / 2 - pill.y - pill.height / 2)).toBeLessThan(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(card.locator('.research-role')).toHaveCount(0);
    }
  });
}

for (const width of [375, 768, 1100, 1280, 1672]) {
  test(`layout, theme stability and accessibility at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const external = [];
    page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4321') && !request.url().startsWith('data:')) external.push(request.url()); });
    await page.addInitScript(() => localStorage.setItem('theme-mode', 'day'));
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const positions = () => page.locator('.wordmark, #primary-nav a, .nav-cv, .theme-toggle, h1, .hero-actions a, .facts-strip, .content-section, .section-heading, .section-title h2, .section-body, .project-card, .case-label, .experience-timeline li, .experience-date, .experience-content h3').evaluateAll(elements => elements.map(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
    const before = await positions();
    for (const theme of ['day', 'night']) {
      if (theme === 'night') await page.locator('.theme-toggle').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('.content-section')).toHaveCount(7);
      await expect(page.locator('h2')).toHaveCount(7);
      await expect(page.locator('.content-section#about')).toHaveCount(0);
      for (const paragraph of content.sections.find(section => section.type === 'about').paragraphs) await expect(page.locator('.hero-description')).toContainText(paragraph);
      await expect(page.locator('[data-cv-link]')).toHaveCount(2);
      await expect(page.locator('.nav-cv')).toBeHidden();
      await expect(page.locator('#contact [data-cv-link]')).toHaveCount(0);
      await expect(page.locator('.hero-actions .cv-pending')).toHaveCount(0);
      await expect(page.locator('.hero-actions [data-cv-link]')).toHaveAttribute('href', '/cv.pdf');
      await expect(page.locator('.hero-actions [data-cv-link]')).toHaveAttribute('download', 'Md_Mine_Uddin_CV.pdf');
      await expect(page.locator('.hero-actions [data-cv-link]')).toHaveAccessibleName('Download CV');
      const cvStyles = await page.locator('[data-cv-link]').evaluateAll(buttons => buttons.map(button => {
        const style = getComputedStyle(button);
        return Object.fromEntries(['border', 'borderRadius', 'fontSize', 'fontWeight', 'lineHeight', 'minHeight', 'padding', 'color'].map(property => [property, style[property]]));
      }));
      expect(cvStyles[0]).toEqual(cvStyles[1]);
      await expect(page.locator('.hero-actions .button-primary')).toHaveAccessibleName('View Projects');
      await expect(page.locator('.project-card figcaption, .project-card .caption-type')).toHaveCount(0);
      const projectButton = await page.locator('.hero-actions .button-primary').boundingBox();
      const cvButton = await page.locator('.hero-actions [data-cv-link]').boundingBox();
      expect(cvButton.y).toBe(projectButton.y);
      expect(cvButton.x).toBeGreaterThan(projectButton.x + projectButton.width);
      await expect(page.locator('body')).not.toContainText('TODO(shanto)');
      await expect(page.locator('#leadership, a[href$="#leadership"]')).toHaveCount(0);
      await expect(page.locator('#experience .section-number')).toHaveText('04');
      const experience = content.sections.find(section => section.id === 'experience');
      const entries = page.locator('#experience .experience-timeline > li');
      await expect(entries).toHaveCount(3);
      expect(await entries.locator('.experience-date').allTextContents()).toEqual(['Aug 2026', 'Feb 2024', 'Oct 2023 – Jan 2024']);
      for (const [index, item] of experience.items.entries()) {
        const entry = entries.nth(index);
        await expect(entry.locator('h3')).toHaveText(item.role);
        await expect(entry.locator('.experience-org')).toHaveText(item.org);
        await expect(entry.locator('.experience-description')).toHaveText(item.text);
        const date = await entry.locator('.experience-date').boundingBox();
        const role = await entry.locator('h3').boundingBox();
        if (width >= 768) expect(date.x + date.width).toBeLessThan(role.x);
        else expect(date.y + date.height).toBeLessThanOrEqual(role.y);
      }
      await expect(page.locator('#experience')).not.toContainText('Technical Lead, Final Year Project team');
      await expect(page.locator('#experience')).not.toContainText('Team Lead, HULT Prize On-Campus Round 2024');
      const education = page.locator('#education .education-list > li');
      await expect(education).toHaveCount(1);
      await expect(education.locator('.experience-date')).toHaveText('Oct 2022 – Feb 2027 (expected)');
      await expect(education.locator('h3')).toHaveText('Bachelor of Science in Computer Science and Engineering');
      await expect(education.locator('.experience-org')).toHaveText('United International University, Dhaka, Bangladesh');
      await expect(education.locator('.education-result')).toHaveText('CGPA 3.82 / 4.00');
      await expect(education.locator('.education-result strong')).toHaveText('3.82');
      expect(await education.locator('.education-result strong').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(24);
      await expect(page.locator('#education .coursework h3')).toHaveText('Relevant coursework');
      expect(await page.locator('#education .coursework-list li').allTextContents()).toEqual([
        'Data Structures & Algorithms', 'Artificial Intelligence', 'Machine Learning', 'Data Mining',
        'Database Management Systems', 'Software Engineering', 'Digital Image processing',
      ]);
      await expect(page.locator('#education')).not.toContainText('Higher Secondary Certificate');
      await expect(page.locator('#education')).not.toContainText('Secondary School Certificate');
      const educationDate = await education.locator('.experience-date').boundingBox();
      const qualification = await education.locator('h3').boundingBox();
      if (width >= 768) expect(educationDate.x + educationDate.width).toBeLessThan(qualification.x);
      else expect(educationDate.y + educationDate.height).toBeLessThanOrEqual(qualification.y);
      const honors = page.locator('#honors .honors-entries > li');
      await expect(honors).toHaveCount(3);
      expect(await honors.locator('h3').allTextContents()).toEqual([
        '3rd Runner-Up, UIU CSE Project Show',
        '2nd Runner-Up, HULT Prize On-Campus Round 2024',
        '50% Merit-Based Scholarship',
      ]);
      expect(await honors.locator('.honors-detail').allTextContents()).toEqual([
        'SheSafe, Software Engineering Lab course',
        'United International University (Team Lead)',
        'United International University (Fall 2023, Spring 2024, Spring 2026, Summer 2026)',
      ]);
      await expect(page.locator('#honors .experience-date, #honors time')).toHaveCount(0);
      for (const [index, section] of content.sections.entries()) {
        if (section.type === 'about') continue;
        const element = page.locator(`section#${section.id}`);
        await expect(element).toHaveAttribute('aria-labelledby', `${section.id}-heading`);
        await expect(element.locator('.section-number')).toHaveText(String(index + 1).padStart(2, '0'));
        await expect(element.locator(`h2 .l-${theme}`)).toHaveText(section.day);
        await expect(element.locator(`h2 .l-${theme}`)).toBeVisible();
        await expect(element.locator(`h2 .l-${theme === 'day' ? 'night' : 'day'}`)).toBeHidden();
        await expect(page.locator(`#primary-nav a[href="#${section.id}"] .l-${theme}`)).toHaveText(section.day);
        await expect(element.locator('.section-caption')).toHaveCount(0);
      }
      const research = content.sections.find(section => section.type === 'research');
      const researchTitles = await page.locator('.research-card .research-title-block').evaluateAll(blocks => blocks.map(block => {
        const title = block.querySelector('.research-title').textContent;
        const subtitle = block.querySelector('.research-subtitle');
        return subtitle ? `${title}: ${subtitle.textContent}` : title;
      }));
      expect(researchTitles).toEqual(research.items.map(item => item.title));
      const pillStyles = await page.locator('.status-pill').evaluateAll(pills => pills.map(pill => {
        const style = getComputedStyle(pill);
        return JSON.stringify(['borderRadius', 'borderWidth', 'padding', 'fontFamily', 'fontSize', 'fontWeight', 'minHeight'].map(key => style[key]));
      }));
      expect(new Set(pillStyles).size).toBe(1);
      await expect(page.locator('.research-header .status-pill')).toHaveCount(research.items.length);
      await expect(page.locator('.research-summary')).toHaveCount(5);
      await expect(page.locator('.research-venue')).toHaveCount(1);
      await expect(page.locator('#research .research-role, .research-compact-row, .more-research')).toHaveCount(0);
      await expect(page.locator('#research')).not.toContainText('SheSafe');
      await expect(page.locator('#research')).not.toContainText('My contribution');
      await expect(page.locator('.project-card').first()).toContainText('SheSafe');
      const projects = content.sections.find(section => section.type === 'projects');
      for (const [index, project] of projects.items.entries()) {
        const image = page.locator('.project-card').nth(index).locator('img');
        await expect(image).toHaveAttribute('alt', project.preview.alt);
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
      }
      for (const [index, item] of research.items.entries()) {
        const panel = page.locator('.research-panel').nth(index);
        await expect(panel.locator('.mono-label')).toHaveText(`RESEARCH / ${String(index + 1).padStart(2, '0')}`);
        await expect(panel.locator('.status-pill')).toHaveText(item.status);
        await expect(panel.locator('.research-summary')).toHaveText(item.summary);
        await expect(panel.locator('.research-role, [data-role]')).toHaveCount(0);
        const titleParts = item.title.split(': ');
        await expect(panel.locator('.research-title')).toHaveText(titleParts[0]);
        if (titleParts.length > 1) await expect(panel.locator('.research-subtitle')).toHaveText(titleParts.slice(1).join(': '));
        else await expect(panel.locator('.research-subtitle')).toHaveCount(0);
        const typography = await panel.locator('.research-title').evaluate(el => ({ size: getComputedStyle(el).fontSize, weight: getComputedStyle(el).fontWeight }));
        expect(typography).toEqual({ size: width < 768 ? '20px' : '24px', weight: '600' });
        expect(item).not.toHaveProperty('role');
        expect(item.detail).not.toHaveProperty('role');
        expect(item.detail).not.toHaveProperty('contribution');
        expect(await panel.locator('.stack-tags li').allTextContents()).toEqual(item.tags);
        expect(item.summary.split(/\.\s+(?=[A-Z])/).length).toBeLessThanOrEqual(3);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, failure: n.failureSummary })) }))).toEqual([]);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: `.verification/${width}-${theme}.png`, fullPage: true });
      await page.locator('.project-grid').screenshot({ path: `.verification/projects-${width}-${theme}.png` });
      await page.locator('.research-list').screenshot({ path: `.verification/research-${width}-${theme}.png`, style: '.site-header, .site-header * { visibility: hidden !important; }' });
      await page.evaluate(() => scrollTo(0, 0));
    }
    expect(await positions()).toEqual(before);
    expect(external).toEqual([]);
    await expect(page.locator('.research-panel')).toHaveCount(5);
    await expect(page.locator('#research a')).toHaveCount(0);
    await expect(page.locator('.project-content h3 a')).toHaveCount(3);
    await expect(page.locator('.project-card')).toHaveCount(3);
    await expect(page.locator('.project-preview, .timeline-date')).toHaveCount(0);
    await expect(page.locator('.project-status .status-pill')).toHaveCount(1);
    await expect(page.locator('.skills-grid .skill-card')).toHaveCount(4);
    if (width < 1100) {
      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
      await menu.click();
      await page.locator('#primary-nav a[href="#projects"]').click();
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      await expect(page).toHaveURL(/#projects$/);
    }
    for (const section of content.sections) {
      if (width < 1100) await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.locator(`#primary-nav a[href="#${section.id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${section.id}$`));
      const y = await page.locator(`#${section.id}`).evaluate(element => element.getBoundingClientRect().top);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(1000);
      const headerBottom = await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().bottom);
      expect(y).toBeGreaterThanOrEqual(headerBottom);
      expect(await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().top)).toBe(0);
    }
    await page.getByRole('link', { name: 'Back to top' }).click();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}

test('auto boundaries, explicit persistence, visibility refresh and storage failure', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [hour, minute, theme] of [[5,59,'night'],[6,0,'day'],[17,59,'day'],[18,0,'night']]) {
    await page.clock.install({ time: new Date(2026, 11, 5, hour, minute) });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
  await page.locator('.theme-auto').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await page.clock.setFixedTime(new Date(2026, 11, 6, 10, 0));
  await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } }); });
  await page.reload();
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
});

test('compact opening shows the merged introduction and facts without scrolling', async ({ page }) => {
  for (const viewport of [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }, { width: 1672, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('.facts-strip').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(viewport.height);
    await expect(page.locator('.hero-description')).toContainText('I am pursuing a career in AI/ML engineering.');
    await page.screenshot({ path: `.verification/opening-${viewport.width}.png` });
  }
});

for (const width of [375, 1280]) {
  test(`navigation underline follows scrolling in both directions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const current = page.locator('#primary-nav a[aria-current="location"]');
    await expect(current).toHaveAttribute('href', '#about');
    await page.evaluate(() => document.fonts.ready);
    const headerHeight = await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().height);
    await expect(page.locator('.nav-cv')).toBeHidden();
    for (const section of [...content.sections, ...content.sections.toReversed()]) {
      await page.locator(`#${section.id}`).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await expect(current).toHaveCount(1);
      await expect(current).toHaveAttribute('href', `#${section.id}`);
      if (section.id === 'about') await expect(page.locator('.nav-cv')).toBeHidden();
      else await expect(page.locator('.nav-cv')).toBeVisible();
      expect(await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().height)).toBe(headerHeight);
      if (width >= 1100) expect(await current.evaluate(el => { const theme = document.documentElement.dataset.theme; return getComputedStyle(el.querySelector(`.l-${theme}`), '::after').transform; })).toBe('matrix(1, 0, 0, 1, 0, 0)');
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(current).toHaveAttribute('href', '#contact');
    if (width < 1100) {
      const menuBox = await page.getByRole('button', { name: 'Menu', exact: true }).boundingBox();
      await page.mouse.click(menuBox.x + menuBox.width / 2, menuBox.y + menuBox.height / 2);
      await expect(current).toBeVisible();
      expect(await current.evaluate(el => { const theme = document.documentElement.dataset.theme; return getComputedStyle(el.querySelector(`.l-${theme}`), '::after').transform; })).toBe('matrix(1, 0, 0, 1, 0, 0)');
    }
    const toggleBox = await page.locator('.theme-toggle').boundingBox();
    await page.mouse.click(toggleBox.x + toggleBox.width / 2, toggleBox.y + toggleBox.height / 2);
    await expect(current).toHaveAttribute('href', '#contact');
    await expect(page).toHaveURL('http://127.0.0.1:4321/');
    await page.evaluate(() => scrollTo(0, 0));
    await expect(page.locator('.nav-cv')).toBeHidden();
  });
}

test('no-JS fallback keeps content and mobile navigation accessible', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 900 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4321');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
  await expect(page.locator('#primary-nav a')).toHaveCount(8);
  await expect(page.locator('#primary-nav a').first()).toBeVisible();
  await expect(page.locator('h1')).toHaveText('MD. MINE UDDIN');
  await context.close();
});

test('circular reveal and fade fallback complete without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('theme-mode', 'day'));
  await page.goto('/');
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await page.waitForTimeout(850);
  await page.evaluate(() => { document.startViewTransition = undefined; });
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
  await expect(page.locator('html')).not.toHaveClass(/theme-fading/);
  expect(errors).toEqual([]);
});

test('copy email confirms success and selects the address if clipboard access fails', async ({ page }) => {
  await page.addInitScript(() => {
    window.copiedEmail = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedEmail = text; } } });
  });
  await page.goto('/');
  await page.locator('.copy-email').click();
  await expect(page.getByRole('status')).toHaveText('Copied');
  expect(await page.evaluate(() => window.copiedEmail)).toBe('md.mineuddin121@gmail.com');
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Clipboard blocked'); }; });
  await page.locator('.copy-email').click();
  expect(await page.evaluate(() => window.getSelection().toString())).toBe('md.mineuddin121@gmail.com');
  await expect(page.getByRole('status')).toHaveText('Email selected. Copy the selected text.');
  await expect(page.locator('#contact-email')).toHaveAttribute('href', 'mailto:md.mineuddin121@gmail.com');
});
