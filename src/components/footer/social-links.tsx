import type { ComponentType } from "react";
import { Instagram, Linkedin, Mail } from "lucide-react";

import { GithubIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import type { SocialIconKey, SocialLinkItem } from "./data";

export const socialIconRegistry: Record<
  SocialIconKey,
  ComponentType<{ className?: string }>
> = {
  linkedin: Linkedin,
  github: GithubIcon,
  instagram: Instagram,
  whatsapp: WhatsAppIcon,
  mail: Mail,
};

export function SocialLinks({ items }: { items: SocialLinkItem[] }) {
  return (
    <div className="flex items-center gap-4">
      {items.map((item) => {
        const Icon = socialIconRegistry[item.icon];
        return (
          <a
            key={item.id}
            href={item.href}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            className={`rounded-full border border-border/80 bg-card/80 p-2 text-muted-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-secondary/80 ${item.hoverClassName}`}
            aria-label={item.label}
          >
            <Icon className="w-4 h-4" />
          </a>
        );
      })}
    </div>
  );
}

