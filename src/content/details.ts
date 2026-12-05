import site from './site';
import type { ResearchItem, ProjectItem } from './types';
export type DetailGroup = 'research' | 'projects';
export interface DetailEntry { group: DetailGroup; item: ResearchItem | ProjectItem; number: number; url: string }

export function getDetails(group?: DetailGroup): DetailEntry[] {
  return site.sections.flatMap(section => {
    if ((section.type !== 'research' && section.type !== 'projects') || (group && section.type !== group)) return [];
    return section.items.flatMap((item, index) => item.detail?.enabled === true ? [{
      group: section.type, item, number: index + 1, url: `/${section.type}/${item.slug}/`,
    }] : []);
  });
}
