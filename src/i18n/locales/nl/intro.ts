import { shortVersion } from "../../career";
import { IntroTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlIntro: IntroTranslations = {
  heroTitle: "Ik bouw aan Tikkie Zakelijk en geef nog altijd les: eerst **500 leerlingen**, nu collega's.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React en AWS. Nederlands en Engels.",
  story: [
    "De dag na mijn afstuderen mailde een middelbare school me: de leerlingen hadden **al maanden geen informaticadocent**. Ik zei ja en gaf ze alle 250 les tot de zomer.",
    "Toch miste ik het programmeren, dus na een tijd op reis begon ik in maart 2026 bij **Tikkie Zakelijk**.",
    "Coding agents veranderen hoe software wordt gebouwd, dus ik houd het vak bewust bij: ik werk er dagelijks mee, en op mijn blog laat ik zien waarom **de snelste teams eerst hun controles bouwden**.",
    "Lesgeven doe ik nog steeds graag, dus ik leer collega's werken met AI-agents en gaf mijn team **een presentatie over agentic engineering**.",
    "Naast mijn werk speel ik basgitaar en schaak en leer ik Koreaans.",
  ],
  highlightsHeading: "Waar ik aan werk",
  highlights: {
    blog: {
      title: "Blog",
      text: "Wat ik leer over software bouwen met AI-agents, met de slides en alle bronnen.",
      button: "Lees de blog",
      alt: "Een figuur uit de blog: types, lintregels en notities voor de agent, van sterkste naar zwakste controle",
    },
    lessons: {
      title: "Informaticalessen",
      text: "254 gratis lessen informatica voor havo en vwo, elk met slides, een lesplan en een werkblad.",
      button: "Bekijk de lessen",
      alt: "Slides uit een les over binair zoeken",
    },
  },
  workHeading: "In het kort",
  timeline: shortVersion(
    [
      { from: ["tikkie"], what: "Software engineer bij Tikkie Zakelijk (ABN AMRO)" },
      { from: ["lageWaard"], what: "Docent informatica op CSG De Lage Waard" },
      { from: ["bitsized"], what: "Medeoprichter van Bitsized" },
      { from: ["mscComputerScience", "mscEducation"], what: "Twee masters aan de TU Delft: informatica en de lerarenopleiding informatica" },
      { from: ["bexter", "netcompany"], what: "Parttime developer bij Bexter en Netcompany" },
      { from: ["bsc"], what: "Bachelor Computer Science and Engineering aan de TU Delft" },
    ],
    nlDates,
  ),
  workLink: "Alle werkervaring",
};
