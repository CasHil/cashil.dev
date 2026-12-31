import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlIntro: IntroTranslations = {
  heroTitle: "Software engineer die lesgeeft",
  heroLead: "Ik gaf **500 leerlingen** les, bouw nu aan Tikkie Zakelijk en train collega's in AI.",
  heroFacts: "Ik werk in Amsterdam met TypeScript, React en AWS. Nederlands en Engels.",
  before: "Voor",
  after: "Na",
  story: [
    "Ik ben software engineer en leg dingen net zo graag uit als ik ze bouw, dus werd ik in Delft **eerstegraads bevoegd docent** en gaf ik mijn eerste 250 leerlingen les.",
    "De dag na mijn afstuderen vroeg een middelbare school me voor nog eens 250 leerlingen, die **al maanden geen informaticadocent** hadden. Ik zei ja, werkte met de examenklassen de achterstand weg, en iedereen haalde een voldoende voor informatica.",
    "Toch miste ik het programmeren, dus begon ik na een tijd reizen bij **Tikkie Zakelijk** van ABN AMRO, waarmee bedrijven betaalverzoeken sturen.",
    "Coding agents veranderen ons vak, dus gebruik ik ze dagelijks en **leer ik collega's werken met AI**.",
    "Naast mijn werk speel ik basgitaar, schaak ik en leer ik Koreaans.",
  ],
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
      text: "254 gratis lessen informatica voor havo en vwo, elk met slides, een lesplan en een werkblad.",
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
