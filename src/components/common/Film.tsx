import { useState } from "react";
import { useWhileSeen } from "../../platform/useWhileSeen";

const PHONE = "(max-width: 767px)";
const STANDS_STILL = "(prefers-reduced-motion: reduce)";
const WIDE = { width: 1060, height: 520 };
const TALL = { width: 1040, height: 1644 };

interface FilmProps {
  source: string;
  plays: "once" | "again and again";
  tallOnPhones?: boolean;
}

function MovingPicture({ source, plays, tallOnPhones }: FilmProps) {
  const [playing, setPlaying] = useState(false);
  return (
    <video
      autoPlay
      muted
      loop={plays !== "once"}
      playsInline
      aria-hidden="true"
      onPlaying={() => {
        setPlaying(true);
      }}
      className={`absolute inset-0 h-full w-full ${playing ? "" : "opacity-0"}`}
    >
      {tallOnPhones && <source media={PHONE} src={`${source}-phone.mp4`} />}
      <source src={`${source}.mp4`} />
    </video>
  );
}

export function Still({ source }: { source: string }) {
  return <img src={`${source}.webp`} alt="" loading="lazy" {...WIDE} className="block h-auto w-full" />;
}

export default function Film({ source, plays, tallOnPhones = false }: FilmProps) {
  const [frame, seen] = useWhileSeen<HTMLDivElement>();
  return (
    <div ref={frame} className="relative">
      <picture>
        {tallOnPhones && <source media={`${PHONE} and ${STANDS_STILL}`} srcSet={`${source}-phone-end.webp`} {...TALL} />}
        {tallOnPhones && <source media={PHONE} srcSet={`${source}-phone.webp`} {...TALL} />}
        <source media={STANDS_STILL} srcSet={`${source}-end.webp`} {...WIDE} />
        <Still source={source} />
      </picture>
      {seen && <MovingPicture source={source} plays={plays} tallOnPhones={tallOnPhones} />}
    </div>
  );
}
