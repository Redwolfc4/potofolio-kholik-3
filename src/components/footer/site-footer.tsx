import { FooterDict } from "@/types/i18n";
import { socialLinksData } from "./data";
import { SocialLinks } from "./social-links";

export default function SiteFooter({ dict }: { dict: FooterDict }) {
  return (
    <footer className="w-full border-t border-border/80 bg-card/40 backdrop-blur">
      <div className="px-10 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h3 className="text-lg font-bold text-primary">{dict.logo}</h3>
            <p className="text-start text-sm text-muted-foreground">
              {dict.description}
            </p>
          </div>
          <SocialLinks items={socialLinksData} />
        </div>
        <div className="mt-6 text-start text-xs text-muted-foreground">
          {dict.rights}
        </div>
      </div>
    </footer>
  );
}
