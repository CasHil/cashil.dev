import type { StationId, HowIWorkTranslations } from "../../i18n/types";
import type { Snapshot } from "./github";

interface Station {
  id: StationId;
  here?: number | undefined;
  dot: string;
}

const filled = "bg-text-primary";
const hollow = "border border-text-primary";
const sunny = "bg-accent border border-text-primary";

function stationsFor(now: Snapshot | null): Station[] {
  return [
    { id: "idea", dot: filled },
    { id: "build", here: now?.open.failed, dot: hollow },
    { id: "check", here: now?.open.running, dot: `${filled} still-running` },
    { id: "compare", here: now?.open.passed, dot: sunny },
    { id: "live", here: now?.mergedToday, dot: filled },
  ];
}

function Dots({ here = 0, dot }: Pick<Station, "here" | "dot">) {
  return (
    <div aria-hidden="true" className="flex flex-wrap lg:flex-wrap-reverse content-start gap-1 lg:pb-4">
      {Array.from({ length: here }, (_, at) => (
        <span key={at} data-change className={`w-2.5 h-2.5 rounded-full ${dot}`} />
      ))}
    </div>
  );
}

export default function ChangeMap({ now, copy }: { now: Snapshot | null; copy: HowIWorkTranslations }) {
  return (
    <ol className="grid lg:grid-cols-5">
      {stationsFor(now).map(({ id, here, dot }, at) => {
        const { name, text, count } = copy.stations[id];
        return (
          <li key={id} data-station={id} className="relative pl-8 pb-8 lg:pl-0 lg:pr-6 lg:pb-0 lg:flex lg:flex-col">
            {at < 4 && <span aria-hidden="true" className="absolute w-0.5 bg-text-primary lg:hidden" style={{ left: 7, top: 16, height: "100%" }} />}
            <div className="hidden lg:flex items-end" style={{ minHeight: 104 }}><Dots here={here} dot={dot} /></div>
            <div aria-hidden="true" className="absolute left-0 top-1.5 lg:static lg:flex lg:items-center lg:-mr-6">
              <span className="block w-4 h-4 rounded-full bg-text-primary shrink-0" />
              {at < 4 && <span className="hidden lg:block grow h-0.5 bg-text-primary" />}
            </div>
            <h3 className="text-xl leading-tight lg:pt-4">{name}</h3>
            <p className="mt-2 max-w-[44ch] text-base">{text}</p>
            {here !== undefined && (
              <p className="mt-2 text-base font-semibold text-text-primary tabular-nums">{count.replace("{n}", String(here))}</p>
            )}
            <div className="mt-2 lg:hidden"><Dots here={here} dot={dot} /></div>
          </li>
        );
      })}
    </ol>
  );
}
