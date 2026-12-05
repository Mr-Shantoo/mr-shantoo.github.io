import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = process.argv[2] ? path.resolve(process.argv[2]) : fileURLToPath(new URL('../', import.meta.url));
const marker = 'TODO(shanto)';
const groups = { 'Content TODOs': [], 'Source TODOs': [], 'CV readiness': [], 'Placeholder files': [], 'Unreviewed details': [], 'Blocked terms': [] };
const contentPath = 'src/content/site.json';
const site = JSON.parse(await readFile(path.join(root, contentPath), 'utf8'));

function scanContent(value, key = '') {
  if (typeof value === 'string' && value.includes(marker)) groups['Content TODOs'].push(`${key}: ${value}`);
  else if (value && typeof value === 'object') {
    for (const [child, item] of Object.entries(value)) scanContent(item, key ? `${key}.${child}` : child);
  }
}
scanContent(site);
if (site.cv?.ready !== true) groups['CV readiness'].push(`cv.ready = ${JSON.stringify(site.cv?.ready) ?? 'missing'}`);

for (const [sectionIndex, section] of (site.sections || []).entries()) {
  for (const [index, item] of (section.items || []).entries()) {
    if (item?.detail?.enabled === true && item.detail.reviewed !== true) {
      groups['Unreviewed details'].push(`${contentPath}:sections.${sectionIndex}.items.${index}.detail.reviewed = ${JSON.stringify(item.detail.reviewed) ?? 'missing'} (/${section.type}/${item.slug}/)`);
    }
  }
}

const BLOCKED_TERMS = ['%', 'accuracy', 'F1', 'AUC', 'precision', 'recall', 'replay', 'ECCE', 'supervisor', '30/30', '0.5 ms', '55%', '65%', '48%'];
// Scan every string in the source JSON, including disabled and editorial fields.
function scanRendered(value, field = '', allowances = []) {
  if (typeof value === 'string') {
    for (const term of BLOCKED_TERMS) {
      if (value.toLowerCase().includes(term.toLowerCase()) && !allowances.some(allowed => allowed.toLowerCase() === term.toLowerCase())) {
        groups['Blocked terms'].push(`${contentPath}:${field}: "${term}" in ${JSON.stringify(value)}`);
      }
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => scanRendered(item, `${field}.${index}`));
  } else if (value && typeof value === 'object') {
    if ('text' in value && Array.isArray(value.allowBlocked)) {
      scanRendered(value.text, field, value.allowBlocked);
      return;
    }
    for (const [key, item] of Object.entries(value)) {
      if (key === 'allowBlocked') continue;
      scanRendered(item, field ? `${field}.${key}` : key);
    }
  }
}
scanRendered(site);

async function walk(directory) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await walk(relative));
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}
for (const file of await walk('src')) {
  if (file === contentPath) continue;
  if (!/\.(?:astro|[cm]?[jt]sx?|css|json|html|txt)$/i.test(file)) continue;
  const lines = (await readFile(path.join(root, file), 'utf8')).split(/\r?\n/);
  lines.forEach((line, index) => { if (line.includes(marker)) groups['Source TODOs'].push(`${file}:${index + 1}: ${line.trim()}`); });
}
for (const file of [...await walk('public'), ...await walk('src')]) {
  const reasons = [];
  if (/(?:^|[\/_.-])(?:placeholder|dummy|sample)(?:[\/_.-]|$)/i.test(file)) reasons.push('placeholder filename');
  if (/\.(?:pdf|txt|html|svg|json)$/i.test(file) && !/license/i.test(file) && file !== contentPath) {
    const text = (await readFile(path.join(root, file), 'utf8')).replace(/\\([()\\])/g, '$1');
    if (/TODO\(shanto\)|\bplaceholder\b|\blorem ipsum\b|\breplace me\b/i.test(text)) reasons.push('placeholder content');
  }
  if (reasons.length) groups['Placeholder files'].push(`${file} (${reasons.join(', ')})`);
}
// A removed CV still blocks launch when the content claims it is ready.
try { await readFile(path.join(root, site.cv?.href?.replace(/^\//, 'public/') || 'public/cv.pdf')); }
catch { groups['Placeholder files'].push('public/cv.pdf (CV file missing)'); }

let count = 0;
for (const [heading, items] of Object.entries(groups)) {
  console.log(`\n${heading} (${items.length})`);
  for (const item of items) console.log(`  - ${item}`);
  count += items.length;
}
console.log(count ? `\nLaunch blocked: ${count} outstanding items.` : '\nLaunch check passed.');
process.exitCode = count ? 1 : 0;
