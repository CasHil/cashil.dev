import { degrees, roles } from "../i18n/career";

const BLOCKS: Record<string, [string, string?]> = {
  tikkie: ["Tikkie", "Engineer"],
  lageWaard: ["250"],
  stanislas: ["150"],
  pieterGroen: ["100"],
  bitsized: ["Bitsized", "Co-founder"],
  netcompany: ["Netcompany", "Part-time"],
  bexter: ["Bexter", "Part-time developer"],
  mscEducation: ["Teaching MSc"],
  mscComputerScience: ["Computer science", "Master’s"],
  bsc: ["Computer science", "Bachelor’s"],
};
const LANES = [
  { title: "Studying", ids: ["bsc", "mscComputerScience", "mscEducation"] },
  { title: "Building", ids: ["bexter", "netcompany", "bitsized", "tikkie"] },
  { title: "Students", ids: ["lageWaard", "stanislas", "pieterGroen"] },
];
const NOW = 2027;
const FIRST = 2018.66;
const at = (month: string) => Number(month.slice(0, 4)) + (Number(month.slice(5)) - 1) / 12;
const INTERNSHIPS = [
  { id: "stanislas", start: "2024-08", end: "2025-01" },
  { id: "pieterGroen", start: "2020-08", end: "2021-01" },
];
const FACTS = [...roles, ...INTERNSHIPS, ...degrees].map((f) => ({ id: f.id as string, from: at(f.start), to: "end" in f ? at(f.end) + 1 / 12 : NOW }));

export default function Career() {
  return (
    <div className="career" style={{ "--years": NOW - FIRST }}>
      <div className="career-years" aria-hidden="true">
        {[2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019].map((y) => (
          <span key={y} style={{ "--top": NOW - y }}>
            {y}
          </span>
        ))}
      </div>
      {LANES.map(({ title, ids }) => (
        <div key={title} className="career-lane">
          <h2>{title}</h2>
          <ul>
            {FACTS.filter((f) => ids.includes(f.id)).map((f) => (
              <li key={f.id} data-now={f.to === NOW} style={{ "--top": NOW - f.to, "--long": f.to - f.from, "--start": f.from - FIRST }}>
                {BLOCKS[f.id]?.[0]}
                {BLOCKS[f.id]?.[1] && <span>{BLOCKS[f.id]?.[1]}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
