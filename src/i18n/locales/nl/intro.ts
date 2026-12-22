import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlIntro: IntroTranslations = {
  heroTitle: "Ik bouw aan Tikkie Zakelijk en geef nog altijd les: eerst **500 leerlingen**, nu collega's.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React en AWS. Nederlands en Engels.",
  story: [
    "Ik ben software engineer en leg dingen net zo graag uit als ik ze bouw, dus aan de TU Delft werd ik ook **eerstegraads bevoegd docent**.",
    "De dag na mijn afstuderen vroeg een middelbare school of ik kon inspringen: hun 250 leerlingen hadden **al maanden geen informaticadocent**. Ik zei ja, haalde de examenklassen bij en zorgde dat ze allemaal hun school konden afmaken.",
    "Toch miste ik het programmeren, dus na een tijd op reis begon ik in maart 2026 bij **Tikkie Zakelijk**.",
    "Coding agents veranderen hoe software wordt gebouwd, dus ik werk er dagelijks mee en **leer collega's werken met AI**.",
    "Naast mijn werk speel ik basgitaar en schaak en leer ik Koreaans.",
  ],
  highlightsHeading: "Waar ik aan werk",
  highlights: {
    doubletake: {
      title: "Doubletake",
      text: "Mijn opensourcetool om pull requests te controleren: hij filmt elke wijziging voor en na, zodat je die vanaf je telefoon kunt goedkeuren.",
      button: "Bekijk op GitHub",
    },
    blog: {
      title: "Blog",
      text: "Wat ik leer over software bouwen met AI-agents, met de slides en alle bronnen.",
      button: "Lees de blog",
    },
    lessons: {
      title: "Informaticalessen",
      text: "254 gratis lessen informatica voor havo en vwo, elk met slides, een lesplan en een werkblad.",
      button: "Bekijk de lessen",
    },
    fractals: {
      title: "Fractal Drawer",
      text: "Vijf beroemde fractals om te bouwen, in te zoomen en mee te spelen, elk met het recept, de wiskunde en de geschiedenis.",
      button: "Ontdek de fractals",
    },
    olafRs: {
      title: "olaf-rs",
      text: "Olaf, de tool van Joren Six die audio herkent, herschreven in Rust. Probeer hem in je browser: hij herkent een opname aan een paar seconden geluid.",
      button: "Probeer de demo",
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
