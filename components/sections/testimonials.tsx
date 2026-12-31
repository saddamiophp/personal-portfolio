import { TestimonialCarousel } from "@/components/testimonials/carousel";
import { Section } from "@/components/ui/section";
import { getContent } from "@/lib/content";
import type { Testimonial } from "@/lib/content-schemas";
import {
  approvedTestimonials,
  hasTestimonialsSection,
} from "@/lib/testimonials";

export function TestimonialsView({ items }: { items: readonly Testimonial[] }) {
  if (!hasTestimonialsSection(items)) return null;
  return (
    <Section id="testimonials" eyebrow="Testimonials" title="What people say">
      <TestimonialCarousel items={approvedTestimonials(items)} />
    </Section>
  );
}

export function Testimonials() {
  return <TestimonialsView items={getContent().testimonials} />;
}
