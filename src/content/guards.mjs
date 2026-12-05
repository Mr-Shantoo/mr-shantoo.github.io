const marker = ['TODO', '(shanto)'].join('');
export const isText = value => typeof value === 'string' && value.trim() !== '' && !value.includes(marker);

// An allowance belongs to one text field: { text: '...', allowBlocked: ['term'] }.
export function publishable(value) {
  if (typeof value === 'string') return isText(value) ? value : undefined;
  if (Array.isArray(value)) return value.map(publishable).filter(item => item !== undefined);
  if (value && typeof value === 'object') {
    if ('text' in value && Array.isArray(value.allowBlocked)) return publishable(value.text);
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'allowBlocked').map(([key, item]) => [key, publishable(item)]).filter(([, item]) => item !== undefined));
  }
  return value;
}

const captionTypes = ['actual-screenshot', 'illustrative', 'diagram'];
export function validateImage(image, field) {
  if (!image) return;
  if (!isText(image.alt)) throw new Error(`${field}.alt is required for every image.`);
  if (!captionTypes.includes(image.captionType)) throw new Error(`${field}.captionType must be actual-screenshot, illustrative or diagram.`);
  if (!isText(image.src) || !/^\/?src\/assets\/projects\/[a-z0-9-]+\/[\w./-]+\.(png|jpe?g|webp|avif)$/i.test(image.src) || image.src.split('/').includes('..')) {
    throw new Error(`${field}.src must refer to a local image in src/assets/projects/<slug>/.`);
  }
}

export function validateSiteImages(site) {
  for (const [sectionIndex, section] of (site.sections || []).entries()) {
    for (const [index, item] of (section.items || []).entries()) {
      if (typeof item !== 'object' || !item) continue;
      const field = `sections.${sectionIndex}.items.${index}`;
      validateImage(item.preview, `${field}.preview`);
      validateImage(item.detail?.preview, `${field}.detail.preview`);
      for (const [imageIndex, image] of (item.detail?.gallery || []).entries()) validateImage(image, `${field}.detail.gallery.${imageIndex}`);
    }
  }
}
