import type { Profile } from "@/lib/content-schemas";

// Sources: headline = SRD; everything else needs the owner (GitHub profile has no name/bio/email).
export const profile: Profile = {
  name: "[[TODO-OWNER]]",
  headline: "AI Engineer & Full-Stack Developer",
  valueProp: "[[TODO-OWNER]]",
  bio: "[[TODO-OWNER]]",
  location: "[[TODO-OWNER]]",
  stats: [],
  email: "[[TODO-OWNER]]",
  monogram: "[[TODO-OWNER]]",
  resumeUrl: "", // set to "/resume.pdf" once the owner supplies public/resume.pdf
};
