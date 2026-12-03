import { Suspense } from "react";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import Hero from "@/components/hero/hero";
import { Skeleton } from "@/components/ui/skeleton";
import { getDictionary, isValidLocale } from "@/lib/i18n";

function SectionChunkFallback() {
  return (
    <div aria-busy="true" className="w-full py-20 px-6 max-w-6xl mx-auto">
      <Skeleton variant="card" className="h-80 w-full rounded-3xl" />
    </div>
  );
}

// Dynamically import below-the-fold sections while each component handles its own inline skeleton
const About = dynamic(() => import("@/components/about/about"), {
  loading: () => <SectionChunkFallback />,
});
const TechStack = dynamic(() => import("@/components/techstack/techstack"), {
  loading: () => <SectionChunkFallback />,
});
const ExperienceJourney = dynamic(
  () => import("@/components/experience/experience"),
  {
    loading: () => <SectionChunkFallback />,
  }
);
const Projects = dynamic(() => import("@/components/projects/projects"), {
  loading: () => <SectionChunkFallback />,
});
const Education = dynamic(() => import("@/components/education/education"), {
  loading: () => <SectionChunkFallback />,
});
const CertGrid = dynamic(
  () => import("@/components/certifications/certifications"),
  {
    loading: () => <SectionChunkFallback />,
  }
);
const LanguageSection = dynamic(
  () => import("@/components/languages/languages"),
  {
    loading: () => <SectionChunkFallback />,
  }
);
const Marquee = dynamic(() => import("@/components/companies/companies"), {
  loading: () => <SectionChunkFallback />,
});
const ContactForm = dynamic(
  () => import("@/components/contact/contact-form"),
  {
    loading: () => <SectionChunkFallback />,
  }
);

export default async function Home({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [
    common,
    about,
    experience,
    projects,
    certifications,
    techstack,
    education,
    languages,
  ] = await Promise.all([
    getDictionary(lang, "common"),
    getDictionary(lang, "about"),
    getDictionary(lang, "experience"),
    getDictionary(lang, "projects"),
    getDictionary(lang, "certifications"),
    getDictionary(lang, "techstack"),
    getDictionary(lang, "education"),
    getDictionary(lang, "languages"),
  ]);

  return (
    <main className="flex flex-col items-center w-full relative">
      <Hero dict={common.hero} />

      <Suspense fallback={<SectionChunkFallback />}>
        <About dict={about} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <TechStack dict={techstack} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <Marquee dict={common} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <ExperienceJourney dict={experience} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <Projects dict={projects} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <Education dict={education} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <LanguageSection dict={languages} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <CertGrid dict={certifications} />
      </Suspense>

      <Suspense fallback={<SectionChunkFallback />}>
        <ContactForm dict={common.contact} lang={lang} />
      </Suspense>
    </main>
  );
}
