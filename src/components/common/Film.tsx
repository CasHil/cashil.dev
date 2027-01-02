import { useState } from "react";

const PHONE = "(max-width: 767px)";

function MovingPicture({ source, phoneSource, loop }: { source: string; phoneSource: string | undefined; loop: boolean }) {
  const [playing, setPlaying] = useState(false);
  return (
    <video
      autoPlay
      muted
      loop={loop}
      playsInline
      aria-hidden="true"
      onPlaying={() => {
        setPlaying(true);
      }}
      className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${playing ? "" : "opacity-0"}`}
    >
      {phoneSource && <source media={PHONE} src={phoneSource} />}
      <source src={source} />
    </video>
  );
}

interface FilmProps {
  name: string;
  moving: boolean;
  className?: string;
  playOnceFrom?: number;
  tallOnPhones?: boolean;
}

export default function Film({ name, moving, className = "", playOnceFrom, tallOnPhones = false }: FilmProps) {
  const source = `/images/highlights/${name}`;
  const once = playOnceFrom !== undefined;
  return (
    <div className={`relative ${className}`}>
      <picture>
        {tallOnPhones && <source media={PHONE} srcSet={`${source}-phone.webp`} width={526} height={786} />}
        <img src={`${source}.webp`} alt="" loading="lazy" width={1060} height={520} className="block h-auto w-full" />
      </picture>
      {moving && <MovingPicture source={`${source}.mp4${once ? `#t=${playOnceFrom}` : ""}`} phoneSource={tallOnPhones ? `${source}-phone.mp4` : undefined} loop={!once} />}
    </div>
  );
}
