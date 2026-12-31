export function BentoGrid({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${className}`}
      {...props}
    />
  );
}

/** `span` controls width on large screens; tiles stack on mobile. */
export function BentoTile({
  span = 1,
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { span?: 1 | 2 | 3 | 4 }) {
  const spans = {
    1: "",
    2: "lg:col-span-2",
    3: "lg:col-span-3",
    4: "lg:col-span-4",
  } as const;
  return (
    <div
      className={`glass bg-surface-2/60 rounded-lg p-6 ${spans[span]} ${className}`}
      {...props}
    />
  );
}
