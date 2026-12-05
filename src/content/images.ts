import type { ImageMetadata } from 'astro';
import type { LocalImage } from './types';
import { validateImage } from './guards.mjs';

const assets = import.meta.glob<ImageMetadata>('../assets/projects/**/*.{png,jpg,jpeg,webp,avif}', { eager: true, import: 'default' });
export function resolveImage(image: LocalImage): ImageMetadata {
  validateImage(image, 'image');
  const key = image.src.replace(/^\/?src\//, '../');
  const asset = assets[key];
  if (!asset) throw new Error(`Local image not found: ${image.src}`);
  return asset;
}
