import { type ReactNode, useState } from "react";
import type { HowIWorkTranslations } from "../../i18n/types";
import { CAPTION_STARTS } from "./drawing";
import { at } from "./moments";

type Playback = "playing" | "paused" | "done";

const NEXT: Record<Playback, Playback> = { playing: "paused", paused: "playing", done: "playing" };
const SHAPES = { play: "M5 2l10 7-10 7z", pause: "M4 2h4v14H4zM10 2h4v14h-4z" };

export default function Replay({ copy, children }: { copy: HowIWorkTranslations; children: ReactNode }) {
  const [playback, setPlayback] = useState<Playback>("playing");
  const [turn, setTurn] = useState(0);
  const labels = { playing: copy.replay.pause, paused: copy.replay.resume, done: copy.replay.play };
  const press = () => {
    if (playback === "done") setTurn(turn + 1);
    setPlayback(NEXT[playback]);
  };
  const last = copy.story.length - 1;

  return (
    <>
      <div key={turn} data-playback={playback} className="replay">
        {children}
        <ol className="captions">
          {copy.story.map(({ when, what }, step) => {
            const start = CAPTION_STARTS[step] ?? 0;
            const lasts = step === last ? 0.5 : (CAPTION_STARTS[step + 1] ?? start) - start;
            return (
              <li key={what} style={at({ start, lasts })} onAnimationEnd={() => step === last && setPlayback("done")}>
                <span className="block font-display font-extrabold text-3xl leading-tight text-text-primary">{when}</span>
                {what}
              </li>
            );
          })}
        </ol>
      </div>
      <button type="button" onClick={press} className="replay-button font-semibold text-text-primary">
        <svg aria-hidden="true" viewBox="0 0 18 18"><path d={playback === "playing" ? SHAPES.pause : SHAPES.play} /></svg>
        {labels[playback]}
      </button>
    </>
  );
}
