import { About } from "@/components/sections/about";
import { Contact } from "@/components/sections/contact";
import { Demo } from "@/components/sections/demo";
import { Footer } from "@/components/sections/footer";
import { Hero } from "@/components/sections/hero";
import { Projects } from "@/components/sections/projects";
import { Skills } from "@/components/sections/skills";
import { Testimonials } from "@/components/sections/testimonials";

export default function Home() {
  return (
    <>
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
