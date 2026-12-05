import site from './site';
import type { ProjectItem } from './types';
export interface DetailEntry { group: 'projects'; item: ProjectItem; number: number; url: string }

export function getDetails(): DetailEntry[] {
  return site.sections.flatMap(section => {
    if (section.type !== 'projects') return [];
    return section.items.flatMap((item, index) => item.detail?.enabled === true ? [{
      group: section.type, item, number: index + 1, url: `/${section.type}/${item.slug}/`,
    }] : []);
  });
}
