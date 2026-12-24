import type { HowIWorkTranslations } from "../../types";

export const nlHowIWork: HowIWorkTranslations = {
  title: "Zo werk ik",
  intro: "Hoe een wijziging van idee naar een van mijn eigen projecten gaat, met cijfers die rechtstreeks van GitHub komen.",
  mapHeading: "Van idee tot live",
  stations: {
    idea: {
      name: "Ik zeg wat ik wil",
      text: "Ik beschrijf wat er anders moet en wat ik zou nakijken als het af is, vaak met mijn stem op mijn telefoon.",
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
      count: "{n} geslaagd en in de wacht",
    },
    live: {
      name: "Het gaat live",
      text: "Een gemergede wijziging aan een site staat meteen online. Een job kijkt daarna mee en draait de merge terug als er iets stukgaat.",
      count: "{n} gemerged in de laatste 24 uur",
    },
  },
  status: {
    waiting: "De cijfers komen eraan vanaf GitHub.",
    failed: "GitHub geeft nu geen antwoord, dus de cijfers ontbreken. Probeer het over een uur nog eens.",
    loaded: "Elke stip is één wijziging in de vijf projecten hieronder, zoals GitHub die nu laat zien.",
  },
  quiet: "Nog {n} staan open zonder recente check.",
  projectsHeading: "Waar ik aan bouw",
  projectsLegend: "Elk staafje is één ronde van de belangrijkste checks van een project, de oudste eerst. Een hoger staafje duurde langer, en een geel staafje is mislukt.",
  checks: "{passed} van de laatste {all} rondes slaagden, en een ronde duurt meestal {minutes} min.",
  latest: "Laatste wijziging, {ago}:",
  rulesHeading: "Mijn vaste regels",
  rules: [
    "Bij mijn eigen projecten beoordeel ik **wat een wijziging doet**, en strenge checks bewaken de code.",
    "Een fout die twee keer gebeurt **wordt een check**, zodat niemand hem hoeft te onthouden.",
    "Een wijziging aan deze site die **niemand kan zien** merget zichzelf, zodra de checks en een tweede agent akkoord zijn.",
    "Eens per week maakt een job **de code expres stuk**, om te zien of een test het merkt.",
    "Agents beslissen nooit over **de checks zelf**: die wijzigingen wachten altijd op mij.",
  ],
};
