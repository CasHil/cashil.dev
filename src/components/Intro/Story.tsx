import { useLanguage } from "../../context/LanguageContext";
import Marked from "../common/Marked";

export default function Story() {
  const { t } = useLanguage();
  const [opening = "", ...rest] = t.intro.story;

  return (
    <div className="grid gap-7 lg:grid-cols-2 lg:gap-16">
      <p className="text-2xl lg:text-[2rem] leading-[1.3] tracking-[-0.012em] font-medium text-text-primary text-pretty">
        <Marked text={opening} />
      </p>

      <div className="space-y-5 text-text-secondary max-w-[62ch]">
        {rest.map((paragraph) => (
          <p key={paragraph} className="text-lg sm:text-xl leading-relaxed">
            <Marked text={paragraph} />
          </p>
        ))}
      </div>
    </div>
  );
}
