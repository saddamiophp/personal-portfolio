export function SectionHeading({
  id,
  eyebrow,
  children,
}: {
  /** id of the heading element, referenced by the section's aria-labelledby */
  id: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <header data-reveal className="mb-12 max-w-3xl">
      {eyebrow ? (
        <p className="text-violet-text mb-3 font-mono text-sm tracking-widest uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h2
        id={id}
        className="font-display text-4xl font-semibold tracking-tight text-balance md:text-5xl"
      >
        {children}
      </h2>
    </header>
  );
}
