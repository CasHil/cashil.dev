import type { HowIWorkTranslations } from "../../types";

export const nlHowIWork: HowIWorkTranslations = {
  title: "Zo werk ik",
  intro: "Hoe een idee een wijziging in een van mijn eigen projecten wordt, met cijfers rechtstreeks van GitHub.",
  mapHeading: "Van idee tot live",
  stations: {
    idea: {
      name: "Ik zeg wat ik wil",
      text: "Ik beschrijf wat er anders moet en wat ik zou nakijken als het af is, vaak ingesproken op mijn telefoon.",
      count: "",
    },
    build: {
      name: "Een agent bouwt het",
      text: "Een coding agent maakt de wijziging en de tests op een aparte branch. Faalt een check, dan komt de wijziging hier terug.",
      count: "{n} in reparatie",
    },
    check: {
      name: "Checks zoeken fouten",
      text: "Types, tests en foto's van de gewijzigde pagina's. Vaak leest ook een agent mee die de code niet schreef.",
      count: "{n} in controle",
    },
    compare: {
      name: "Ik vergelijk oud en nieuw",
      text: "Ziet iets er anders uit, dan beoordeel ik de beelden naast elkaar. Voor deze stap heb ik Doubletake gebouwd.",
      count: "{n} geslaagd, nog niet gemerged",
    },
    live: {
      name: "Het gaat live",
      text: "Een gemergede wijziging aan een site staat meteen online. Een job kijkt daarna mee en draait de merge terug als er iets stukgaat.",
      count: "{n} gemerged in de laatste 24 uur",
    },
  },
  status: {
    waiting: "De cijfers worden opgehaald bij GitHub.",
    failed: "GitHub geeft nu geen antwoord, dus de cijfers ontbreken. Probeer het over een uur nog eens.",
    loaded: "Elke stip is één wijziging in de vijf projecten hieronder, zoals GitHub die nu laat zien.",
  },
  quiet: "Daarnaast nog open zonder recente check: {n}.",
  projectsHeading: "Waar ik aan bouw",
  projectsLegend: "Elk staafje is één ronde van de belangrijkste checks van een project, de oudste eerst. Een hoger staafje duurde langer, een geel is mislukt en een vaag is nog bezig.",
  checks: "{passed} van de laatste {all} afgeronde rondes slaagden, en een ronde duurt meestal {minutes} min.",
  latest: "Laatste wijziging, {ago}:",
  rulesHeading: "Mijn vaste regels",
  rules: [
    "Bij mijn eigen projecten beoordeel ik **wat een wijziging doet**, en strenge checks bewaken de code.",
    "Een fout die twee keer gebeurt **wordt een check**, zodat niemand hem hoeft te onthouden.",
    "Een wijziging aan deze site die **niemand kan zien** merget vanzelf zodra de checks en een tweede agent akkoord zijn.",
    "Eens per week maakt een job **de code expres stuk**, om te zien of een test het merkt.",
    "Agents maken **de checks nooit zelf soepeler**: die wijzigingen wachten op mij.",
  ],
};
