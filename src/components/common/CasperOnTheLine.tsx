interface CasperOnTheLineProps {
  className: string;
  eager?: boolean;
}

export default function CasperOnTheLine({ className, eager = false }: CasperOnTheLineProps) {
  return (
    <img
      src="/images/casper-on-the-line.webp"
      alt="Casper Hildebrand"
      width={411}
      height={356}
      loading={eager ? "eager" : "lazy"}
      className={`h-auto flex-none print:hidden ${className}`}
    />
  );
}
