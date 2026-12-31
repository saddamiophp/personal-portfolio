import type { Testimonial } from "./content-schemas";

/** Minimum approved testimonials for the section (and its nav link) to render (REQ-008). */
export const MIN_TESTIMONIALS = 2;
export const MAX_TESTIMONIALS = 6;

/** Only entries with the recommender's consent (REQ-025), capped at the section maximum. */
export function approvedTestimonials(list: readonly Testimonial[]) {
  return list.filter((t) => t.approved).slice(0, MAX_TESTIMONIALS);
}

/** Single source of truth for rendering the section and its nav link. */
export function hasTestimonialsSection(list: readonly Testimonial[]) {
  return approvedTestimonials(list).length >= MIN_TESTIMONIALS;
}
