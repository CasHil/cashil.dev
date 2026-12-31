const SCHOOLS = [
  { students: 100, from: 0 },
  { students: 150, from: 12 },
  { students: 250, from: 29 },
];
const DOTS = SCHOOLS.flatMap(({ students, from }) => Array.from({ length: students }, (_, i) => ({ x: from + Math.floor(i / 10), y: i % 10 })));

export default function Students() {
  return (
    <figure className="students">
      <svg viewBox="-0.02 -0.02 53.72 9.9" role="img" aria-label="500 dots in three groups, one dot for each student: 100, 150 and 250">
        {DOTS.map(({ x, y }) => (
          <circle key={`${x}-${y}`} cx={x + 0.34} cy={y + 0.34} r={0.34} />
        ))}
      </svg>
      <figcaption>One dot is one student, at three schools.</figcaption>
    </figure>
  );
}
