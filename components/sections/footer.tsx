import { getContent } from "@/lib/content";

export function Footer() {
  const { profile, social } = getContent();
  const year = new Date().getFullYear();
  const links = social.filter(
    (s) => s.kind !== "email" && !s.url.includes("[[TODO"),
  );
  const owner = profile.name.includes("[[TODO") ? "" : `${profile.name}. `;
  return (
    <footer className="text-muted border-t border-white/10 px-(--spacing-gutter) py-10 text-sm">
      <div className="mx-auto flex w-full max-w-(--container-page) flex-col gap-6">
        <p id="privacy" className="max-w-2xl">
          <strong className="text-ink font-medium">Privacy.</strong> This site
          sets no cookies and uses cookieless Vercel Web Analytics and Speed
          Insights to count visits and measure performance, with no personal
          profiles. The live agent demo sends the prompt you type to an AI
          provider to generate a reply and keeps only a hashed IP rate-limit
          counter. Nothing you enter is stored.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>
            &copy; {year} {owner}All rights reserved.
          </p>
          {links.length ? (
            <ul className="flex gap-4">
              {links.map((s) => (
                <li key={s.kind}>
                  <a
                    href={s.url}
                    rel="noopener noreferrer"
                    className="hover:text-ink inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
