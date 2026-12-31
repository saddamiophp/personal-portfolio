import { EmailActions } from "@/components/contact/email-actions";
import { ButtonLink } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { getContent } from "@/lib/content";
import type { SocialLink } from "@/lib/content-schemas";
import { encodeEmail, isEmail } from "@/lib/email";

const isHttp = (u: string) => /^https?:\/\//.test(u);

export function ContactView({
  email,
  social,
}: {
  email: string;
  social: readonly SocialLink[];
}) {
  const links = social.filter(
    (s) => (s.kind === "linkedin" || s.kind === "github") && isHttp(s.url),
  );
  return (
    <Section id="contact" eyebrow="Contact" title="Get in touch">
      <p className="font-display max-w-4xl text-4xl leading-tight font-semibold text-balance md:text-6xl">
        Have an idea?{" "}
        <span className="text-gradient">Let&apos;s build it.</span>
      </p>
      <div className="mt-10 flex flex-col gap-8">
        {isEmail(email) ? <EmailActions encoded={encodeEmail(email)} /> : null}
        <ul className="flex flex-wrap gap-3">
          {links.map((l) => (
            <li key={l.kind}>
              <ButtonLink
                variant="secondary"
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </ButtonLink>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

export function Contact() {
  const { profile, social } = getContent();
  return <ContactView email={profile.email} social={social} />;
}
