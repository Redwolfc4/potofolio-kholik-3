export type SocialIconKey =
  | "linkedin"
  | "github"
  | "instagram"
  | "whatsapp"
  | "mail";

export interface SocialLinkItem {
  id: SocialIconKey;
  label: string;
  href: string;
  icon: SocialIconKey;
  hoverClassName: string;
  external?: boolean;
}

export const socialLinksData: SocialLinkItem[] = [
  {
    id: "linkedin",
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/salahudin-kholik-prasetyono",
    icon: "linkedin",
    hoverClassName: "hover:text-[#0A66C2]",
    external: true,
  },
  {
    id: "github",
    label: "GitHub",
    href: "https://github.com/Redwolfc4/",
    icon: "github",
    hoverClassName: "hover:text-foreground",
    external: true,
  },
  {
    id: "instagram",
    label: "Instagram",
    href: "https://www.instagram.com/kholikcipuden",
    icon: "instagram",
    hoverClassName: "hover:text-[#E4405F]",
    external: true,
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    href: "https://wa.me/62895359530117",
    icon: "whatsapp",
    hoverClassName: "hover:text-[#25D366]",
    external: true,
  },
  {
    id: "mail",
    label: "Gmail",
    href: "mailto:salahudinkoliq10@gmail.com",
    icon: "mail",
    hoverClassName: "hover:text-[#EA4335]",
    external: false,
  },
];

