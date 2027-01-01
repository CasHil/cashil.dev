import { LESSON_COUNT } from "../../projects";
import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlIntro: IntroTranslations = {
  heroTitle: "Software engineer die lesgeeft",
  heroLead: "Ik gaf 500 leerlingen les, bouw nu aan Tikkie Zakelijk en train collega's in AI.",
  highlightsHeading: "Waar ik aan werk",
  highlights: {
    doubletake: {
      title: "Doubletake",
      text: "Mijn opensourcetool filmt een webapp voor en na elke wijziging, zodat je zelf ziet of die goed is.",
    },
    blog: {
      title: "Blog",
      text: "AI-agents schrijven sneller code dan wij kunnen controleren. Ik schrijf over wat werkt en wat misgaat, in het Engels en met alle bronnen.",
    },
    lessons: {
      title: "Informaticalessen",
      text: `${LESSON_COUNT} gratis lessen informatica voor havo en vwo, elk met slides, een lesplan en een werkblad.`,
    },
    olafRs: {
      title: "olaf-rs",
      text: "Een kleine Shazam in je browser: hij herkent een opname aan een paar seconden geluid. Olaf van Joren Six, herschreven in Rust.",
    },
  },
  projectsLink: "Al mijn projecten",
  workHeading: "In het kort",
  timeline: shortVersion(
    [
      { from: ["tikkie"], what: "Software engineer bij Tikkie Zakelijk (ABN AMRO)" },
      { from: ["lageWaard"], what: "Docent informatica op CSG De Lage Waard" },
      { from: ["bitsized"], what: "Medeoprichter van Bitsized" },
      { from: ["mscComputerScience", "mscEducation"], what: "Master informatica en een lerarenmaster aan de TU Delft" },
      { from: ["bexter", "netcompany"], what: "Parttime developer bij Bexter en Netcompany" },
      { from: ["bsc"], what: "Bachelor Computer Science and Engineering aan de TU Delft" },
    ],
    nlDates,
  ),
  workLink: "Alle werkervaring",
};
