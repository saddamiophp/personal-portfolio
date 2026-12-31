import { About } from "@/components/sections/about";
import { Contact } from "@/components/sections/contact";
import { Demo } from "@/components/sections/demo";
import { Footer } from "@/components/sections/footer";
import { Hero } from "@/components/sections/hero";
import { Projects } from "@/components/sections/projects";
import { Skills } from "@/components/sections/skills";
import { Testimonials } from "@/components/sections/testimonials";
import { Header } from "@/components/nav/header";
import { getContent } from "@/lib/content";
import { buildPersonJsonLd, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { hasTestimonialsSection } from "@/lib/testimonials";

export default function Home() {
  const { profile, social, testimonials } = getContent();
  const monogram = profile.monogram.includes("[[TODO") ? "•" : profile.monogram;
  const jsonLd = buildPersonJsonLd(profile, social, SITE_URL);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <Header
        monogram={monogram}
        resumeUrl={profile.resumeUrl || undefined}
        hiddenIds={hasTestimonialsSection(testimonials) ? [] : ["testimonials"]}
      />
      <main id="main" tabIndex={-1} className="flex-1">
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Demo />
        <Testimonials />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
