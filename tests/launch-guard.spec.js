import { test, expect } from '@playwright/test';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { publishable, validateSiteImages } from '../src/content/guards.mjs';

test('launch guard finds content, source and PDF placeholders and passes clean content', async () => {
  await mkdir('.verification', { recursive: true });
  const fixture = await mkdtemp(path.resolve('.verification/launch-fixture-'));
  await mkdir(path.join(fixture, 'src/content'), { recursive: true });
  await mkdir(path.join(fixture, 'public'), { recursive: true });
  const contentFile = path.join(fixture, 'src/content/site.json');
  await writeFile(contentFile, JSON.stringify({ cv: { ready: false, href: '/cv.pdf' }, note: 'TODO(shanto): confirm' }));
  await writeFile(path.join(fixture, 'src/draft.astro'), '<!-- TODO(shanto): finish -->');
  await writeFile(path.join(fixture, 'public/cv.pdf'), '%PDF-1.4\n(TODO\\(shanto\\): replace CV)');
  const check = () => spawnSync(process.execPath, ['scripts/check-launch.mjs', fixture], { encoding: 'utf8' });
  const blocked = check();
  expect(blocked.status).toBe(1);
  for (const group of ['Content TODOs (1)', 'Source TODOs (1)', 'CV readiness (1)', 'Placeholder files (1)']) expect(blocked.stdout).toContain(group);
  expect(blocked.stdout).toContain('public/cv.pdf (placeholder content)');
  await writeFile(contentFile, JSON.stringify({ cv: { ready: true, href: '/cv.pdf' } }));
  await writeFile(path.join(fixture, 'src/draft.astro'), '<p>Verified content</p>');
  await writeFile(path.join(fixture, 'public/cv.pdf'), '%PDF-1.4\n(Real CV fixture)');
  const clean = check();
  expect(clean.status).toBe(0);
  expect(clean.stdout).toContain('Launch check passed.');
  await writeFile(path.join(fixture, 'public/placeholder.webp'), 'fixture image');
  const placeholder = check();
  expect(placeholder.status).toBe(1);
  expect(placeholder.stdout).toContain('public/placeholder.webp (placeholder filename)');
});

test('launch guard blocks unreviewed enabled details and each prohibited term with scoped overrides', async () => {
  await mkdir('.verification', { recursive: true });
  const fixture = await mkdtemp(path.resolve('.verification/claims-fixture-'));
  await mkdir(path.join(fixture, 'src/content'), { recursive: true });
  await mkdir(path.join(fixture, 'public'), { recursive: true });
  await writeFile(path.join(fixture, 'public/cv.pdf'), '%PDF-1.4\n(CV fixture)');
  const contentFile = path.join(fixture, 'src/content/site.json');
  const data = { cv: { ready: true, href: '/cv.pdf' }, sections: [{ type: 'research', items: [{ slug: 'test', detail: { enabled: true, reviewed: false, problem: 'Verified problem' } }] }] };
  const detail = data.sections[0].items[0].detail;
  const check = async () => { await writeFile(contentFile, JSON.stringify(data)); return spawnSync(process.execPath, ['scripts/check-launch.mjs', fixture], { encoding: 'utf8' }); };
  const unreviewed = await check();
  expect(unreviewed.status).toBe(1);
  expect(unreviewed.stdout).toContain('Unreviewed details (1)');
  expect(unreviewed.stdout).toContain('sections.0.items.0.detail.reviewed = false');
  detail.reviewed = true;
  expect((await check()).status).toBe(0);
  for (const term of ['%', 'accuracy', 'F1', 'AUC', 'precision', 'recall', 'replay', 'ECCE', 'supervisor', '30/30', '0.5 ms', '55%', '65%', '48%']) {
    detail.problem = `Seeded ${term.toUpperCase()} claim`;
    const blocked = await check();
    expect(blocked.status).toBe(1);
    expect(blocked.stdout).toContain('src/content/site.json:sections.0.items.0.detail.problem:');
    detail.problem = { text: `Seeded ${term.toUpperCase()} claim`, allowBlocked: term.includes('%') && term !== '%' ? [term, '%'] : [term] };
    expect((await check()).status).toBe(0);
    detail.approach = `Unapproved ${term} claim`;
    expect((await check()).status).toBe(1);
    delete detail.approach;
  }
  detail.enabled = false;
  detail.reviewed = false;
  detail.problem = 'Unpublished accuracy claim';
  const disabled = await check();
  expect(disabled.status).toBe(1);
  expect(disabled.stdout).toContain('Unreviewed details (0)');
  expect(disabled.stdout).toContain('src/content/site.json:sections.0.items.0.detail.problem: "accuracy"');
});

test('image validation rejects missing alt, caption types and remote paths; TODO fields stay unpublished', () => {
  const image = { src: 'src/assets/projects/shesafe/screen.png', alt: 'SOS screen', captionType: 'actual-screenshot', caption: 'SOS screen' };
  const makeSite = value => ({ sections: [{ items: [{ detail: { gallery: [value] } }] }] });
  expect(() => validateSiteImages(makeSite(image))).not.toThrow();
  for (const field of ['alt', 'captionType']) {
    const invalid = { ...image }; delete invalid[field];
    expect(() => validateSiteImages(makeSite(invalid))).toThrow(new RegExp(field));
  }
  expect(() => validateSiteImages(makeSite({ ...image, src: 'https://example.com/image.png' }))).toThrow(/local image/);
  expect(publishable({ problem: 'TODO(shanto)', approach: 'Draft. TODO(shanto): confirm.', limits: { text: 'Allowed accuracy reference', allowBlocked: ['accuracy'] } })).toEqual({ limits: 'Allowed accuracy reference' });
});
