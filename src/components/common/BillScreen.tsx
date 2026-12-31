import { useLanguage } from "../../context/LanguageContext";

interface BillScreenProps {
  moment: "before" | "after";
  label: string;
  eager?: boolean;
}

const HEIGHTS = { before: 170, after: { wide: 753, phone: 778 } };

export default function BillScreen({ moment, label, eager = false }: BillScreenProps) {
  const { language } = useLanguage();
  const inDutch = language === "nl" ? "-nl" : "";
  const heights = moment === "after" ? HEIGHTS.after : { wide: HEIGHTS.before, phone: HEIGHTS.before };
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-xl lg:text-2xl leading-none font-extrabold text-text-primary">{label}</figcaption>
      <picture>
        <source
          media="(max-width: 639px)"
          srcSet={`/images/highlights/bill-${moment}-phone${inDutch}.webp`}
          width={775}
          height={heights.phone}
        />
        <img
          src={`/images/highlights/bill-${moment}-wide${inDutch}.webp`}
          alt=""
          width={1180}
          height={heights.wide}
          loading={eager ? "eager" : "lazy"}
          className="block h-auto w-full"
        />
      </picture>
    </figure>
  );
}
