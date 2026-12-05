export interface ThemeLabels { day: string; night: string }
export interface LocalImage {
  src: string; alt: string; captionType: 'actual-screenshot' | 'illustrative' | 'diagram'; caption?: string;
}
export interface Detail {
  enabled: boolean; reviewed: boolean; role?: string; status?: string;
  source?: { kind: 'private' } | { kind: 'public'; url: string };
  tags?: string[]; problem?: string; approach?: string; evidence?: string; limits?: string; contribution?: string;
  preview?: LocalImage | null; gallery?: LocalImage[];
}
export interface SectionBase extends ThemeLabels { id: string; type: string }
export interface ResearchItem {
  title: string; status?: string; tags: string[]; slug: string; detail: Detail;
  venue?: string; summary?: string;
  scope?: { value: string; label: string }[];
}
export interface ProjectItem {
  title: string; description: string; role: string; status?: string;
  tags: string[]; repo?: string; public: boolean;
  preview?: LocalImage | null; slug: string; detail: Detail;
}
export type ContentSection =
  | (SectionBase & { type: 'about'; paragraphs: string[] })
  | (SectionBase & { type: 'research'; items: ResearchItem[] })
  | (SectionBase & { type: 'projects'; items: ProjectItem[] })
  | (SectionBase & { type: 'experience'; items: { date: string; role: string; org: string; text: string }[] })
  | (SectionBase & { type: 'skills'; verified: boolean; verificationNote?: string; groups: { heading: string; skills: string[] }[] })
  | (SectionBase & { type: 'education'; items: { dates: string; qualification: string; institution: string; result: string }[]; coursework?: { title: string; items: string[] } })
  | (SectionBase & { type: 'honors'; items: { title: string; detail: string }[] })
  | (SectionBase & { type: 'contact'; email: string; profiles: { label: string; url: string; verificationNote?: string }[] });
export interface SiteContent {
  meta: { title: string; description: string };
  wordmark: string; skipLink: string; navigationLabel: string; menu: string;
  theme: ThemeLabels & { auto: string; autoLabel: string; switchToDay: string; switchToNight: string };
  cv: ThemeLabels & { ready: boolean; href: string; pending: string };
  hero: { label: string; heading: string; subtitle: string; text: string; projects: ThemeLabels; cv: ThemeLabels };
  facts: { label: string; value?: string; source?: 'graduation' | 'cgpa' }[];
  labels: { research: string; featuredResearch: string; project: string; viewProject: string; sourceCode: string; cumulativeGpa: string; contactHeadline: string; case: string; details: string; source: string; role: string; copy: string; copied: string; selectEmail: string; captionPrefix: string };
  sections: ContentSection[];
  footer: { copyright: string; backToTop: string };
  todos: Record<string, string>;
  detailLabels: {
    backResearch: ThemeLabels; backProjects: ThemeLabels; research: ThemeLabels; projects: ThemeLabels;
    role: string; stack: string; source: string; publicSource: string; privateSource: string;
    previous: string; next: string; navigation: string;
    headings: Record<'problem' | 'approach' | 'blueprint' | 'evidence' | 'limits' | 'contribution', ThemeLabels>;
    captionTypes: Record<LocalImage['captionType'], string>;
  };
  notFound: { title: string; description: string; label: string; home: string };
  person: { name: string; url: string; alumniOf: string };
}
