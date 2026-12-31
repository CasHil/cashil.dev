import { useState } from "react";

function MovingPicture({ source }: { source: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <video
      src={source}
      autoPlay
      muted
      loop
      playsInline
      aria-hidden="true"
      onPlaying={() => {
        setPlaying(true);
      }}
      className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${playing ? "" : "opacity-0"}`}
    />
  );
}

export default function Film({ name, moving, className }: { name: string; moving: boolean; className: string }) {
  const source = `/images/highlights/${name}`;
  return (
    <div className={`relative ${className}`}>
      <img src={`${source}.webp`} alt="" loading="lazy" width={1060} height={520} className="block h-auto w-full" />
      {moving && <MovingPicture source={`${source}.mp4`} />}
    </div>
  );
}
