import { SectionHeading } from "./section-heading";

/** Section shell: stable id, exactly one h2, labelled landmark. */
export function Section({
  id,
  title,
  eyebrow,
  children,
}: {
  id: string;
  title: string;
  eyebrow?: string;
  children?: React.ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="px-(--spacing-gutter) py-(--spacing-section)"
    >
      <div className="mx-auto w-full max-w-(--container-page)">
        <SectionHeading id={headingId} eyebrow={eyebrow}>
          {title}
        </SectionHeading>
        {children}
      </div>
    </section>
  );
}
