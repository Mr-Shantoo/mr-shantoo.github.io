import data from './site.json';
import type { SiteContent } from './types';
import { publishable, validateSiteImages } from './guards.mjs';

validateSiteImages(data);
export default publishable(data) as SiteContent;

const profiles = data.sections.find(section => section.type === 'contact')?.profiles || [];
export const personSchema = {
  '@context': 'https://schema.org', '@type': 'Person', ...data.person,
  sameAs: profiles.filter(profile => profile.url && !profile.verificationNote?.includes(['TODO', '(shanto)'].join(''))).map(profile => profile.url),
};
