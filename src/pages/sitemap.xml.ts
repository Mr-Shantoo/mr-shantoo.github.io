import type { APIRoute } from 'astro';
import { getDetails } from '../content/details';
export const prerender = true;
export const GET: APIRoute = ({ site }) => {
  const urls = ['/', ...getDetails().map(entry => entry.url)].map(route => new URL(route, site).href);
  const escapeXml = (value: string) => value.replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${escapeXml(url)}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
