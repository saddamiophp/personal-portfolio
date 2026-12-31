import Image from "next/image";
import { ResumeButton } from "@/components/about/resume-button";
import { Reveal } from "@/components/about/reveal";
import { Section } from "@/components/ui/section";
import { getContent } from "@/lib/content";
import { TODO_MARKER } from "@/lib/content-check";
import { formatRange, sortExperience } from "@/lib/experience";

export function About() {
  const { profile, experience } = getContent();
  const items = sortExperience(experience);
  const photo =
    profile.photo && profile.photo !== TODO_MARKER ? profile.photo : null;

  return (
    <Section id="about" eyebrow="About" title="About and experience">
      <div className="grid gap-10 md:grid-cols-[auto_1fr] md:items-start">
        {photo ? (
          <Image
            src={photo}
            alt={`Portrait of ${profile.name}`}
            width={240}
            height={240}
            sizes="240px"
            className="size-40 rounded-2xl object-cover md:size-60"
          />
        ) : (
          <div
            aria-hidden="true"
            className="glass font-display text-gradient flex size-40 items-center justify-center rounded-2xl text-6xl font-semibold md:size-60"
          >
            {profile.monogram}
          </div>
        )}
        <div>
          <p className="text-ink max-w-prose text-lg leading-relaxed">
            {profile.bio}
          </p>
          {profile.stats.length > 0 && (
            <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {profile.stats.map((s) => (
                <div key={s.label} className="glass rounded-xl p-4">
                  <dt className="text-muted text-sm">{s.label}</dt>
                  <dd className="font-display text-2xl font-semibold">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-8">
            <ResumeButton href={profile.resumeUrl} />
          </div>
        </div>
      </div>

      <h3 className="font-display mt-16 text-2xl font-semibold">Experience</h3>
      <ol
        aria-label="Experience timeline"
        className="mt-8 space-y-8 border-l border-white/10 pl-6"
      >
        {items.map((e) => (
          <Reveal key={e.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute top-2 -left-[1.9rem] size-2.5 rounded-full bg-[image:var(--gradient-accent)]"
            />
            <h4 className="text-lg font-semibold">
              {e.role} <span className="text-muted font-normal">·</span>{" "}
              {e.companyUrl ? (
                <a
                  href={e.companyUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="underline-offset-4 hover:underline"
                >
                  {e.company}
                </a>
              ) : (
                e.company
              )}
            </h4>
            <p className="text-muted text-sm">{formatRange(e.start, e.end)}</p>
            <ul className="text-ink mt-3 list-disc space-y-1 pl-5">
              {e.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
