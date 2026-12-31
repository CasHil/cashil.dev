import { useState } from "react";

const LAST = 500;
interface Range {
  low: number;
  high: number;
}
const middle = ({ low, high }: Range) => Math.floor((low + high) / 2);

export default function Guess() {
  const [ranges, setRanges] = useState<Range[]>([{ low: 1, high: LAST }]);
  const [found, setFound] = useState(false);
  const now = ranges[ranges.length - 1] as Range;
  const guess = middle(now);
  const left = now.high - now.low + 1;
  const narrow = (next: Range) => {
    setRanges([...ranges, next]);
    if (next.low === next.high) setFound(true);
  };
  const again = () => {
    setRanges([{ low: 1, high: LAST }]);
    setFound(false);
  };
  return (
    <section className="guess" aria-labelledby="guess-title">
      <h2 id="guess-title">Think of a number from 1 to 500. I’ll find it in nine questions.</h2>
      <div className="guess-play" aria-live="polite">
        <p className="guess-number">
          <span>{found ? "It’s" : "Is it"}</span>
          <strong key={guess}>
            {guess}
            {found ? "." : "?"}
          </strong>
        </p>
        <div className="guess-buttons">
          {found ? (
            <button type="button" onClick={again}>
              Again
            </button>
          ) : (
            <>
              <button type="button" disabled={guess === now.low} onClick={() => narrow({ low: now.low, high: guess - 1 })}>
                Lower
              </button>
              <button type="button" className="guess-yes" onClick={() => setFound(true)}>
                Yes
              </button>
              <button type="button" disabled={guess === now.high} onClick={() => narrow({ low: guess + 1, high: now.high })}>
                Higher
              </button>
            </>
          )}
        </div>
      </div>
      <div className="guess-lines" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => {
          const asked = ranges[i];
          if (!asked && found) return <div key={i} className="guess-line" />;
          const size = left / LAST / 2 ** (i - ranges.length + 1);
          const line = asked
            ? { "--low": (asked.low - 1) / LAST, "--size": (asked.high - asked.low + 1) / LAST, "--guess": (middle(asked) - 0.5) / LAST }
            : { "--low": (guess - 0.5) / LAST - size / 2, "--size": size };
          return (
            <div key={i} className={asked ? "guess-line asked" : "guess-line ahead"} style={line}>
              <b />
              {asked && <i />}
            </div>
          );
        })}
      </div>
      <p className="guess-left">
        {found ? `Found in ${ranges.length} ${ranges.length === 1 ? "question" : "questions"}.` : `Question ${ranges.length}: ${left} ${left === 1 ? "number" : "numbers"} left`}
      </p>
      <p className="guess-why">My lesson on binary search opens with this game. Every answer rules out half, so nine is enough.</p>
    </section>
  );
}
