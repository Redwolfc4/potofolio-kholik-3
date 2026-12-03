import NotFoundBackground from "./background";
import NotFoundHeader from "./header";
import NotFoundActions from "./actions";
import NotFoundInfoCards from "./info-cards";
import NotFoundIllustration from "./illustration";
import { CommonDict } from "@/types/i18n";

export default function NotFoundPage({ dict }: { dict: CommonDict }) {
  const { notFound } = dict;

  return (
    <main className="relative flex h-dvh max-h-screen w-full items-center justify-center overflow-hidden px-4 py-4 sm:px-6 sm:py-6">
      <NotFoundBackground />

      <section className="relative max-h-full w-full max-w-5xl overflow-hidden rounded-[2rem] border border-border/60 bg-card/70 p-5 shadow-[0_28px_100px_rgba(95,58,34,0.16)] backdrop-blur-xl sm:p-6 lg:p-8 dark:shadow-[0_28px_100px_rgba(0,0,0,0.34)]">
        <div className="grid items-center gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
          <div className="space-y-4 lg:space-y-5">
            <NotFoundHeader title={notFound.title} subtitle={notFound.subtitle} />
            <NotFoundActions buttonHome={notFound.buttonHome} buttonSwitch={notFound.buttonSwitch} />
            <NotFoundInfoCards
              infoUrl={notFound.infoUrl}
              infoUrlDesc={notFound.infoUrlDesc}
              infoNav={notFound.infoNav}
              infoNavDesc={notFound.infoNavDesc}
            />
          </div>

          <NotFoundIllustration />
        </div>
      </section>
    </main>
  );
}

