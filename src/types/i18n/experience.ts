export interface ExperienceItem {
  id: string;
  company: string;
  position: string;
  period: string;
  location: string;
  description: string[];
  techStack: string[];
  logo?: string;
  previewImage?: string;
  previewAlt?: string;
  projectUrl?: string;
}

export interface ExperienceDict {
  title: string;
  viewDetails: string;
  showMore: string;
  showLess: string;
  responsibilities: string;
  techStack: string;
  items: ExperienceItem[];
}
