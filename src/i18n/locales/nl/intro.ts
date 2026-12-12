import { shortVersion } from "../../career";
import { IntroTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlIntro: IntroTranslations = {
  heroTitle: "Ik bouw aan Tikkie Zakelijk en gaf daarvoor **500 leerlingen** informatica.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React en AWS. Nederlands en Engels.",
  story: [
    "De dag na mijn afstuderen mailde een middelbare school me: de leerlingen hadden **al maanden geen informaticadocent**. Ik zei ja en gaf er tot de zomer les.",
    "Onderwijs was niet nieuw voor me: tijdens mijn master richtte ik **Bitsized** mee op, waar leerlingen in de browser code schreven en draaiden.",
    "Na die zomer ging ik op reis, en in maart 2026 begon ik als software engineer bij **Tikkie Zakelijk**.",
    "Coding agents hebben mijn werk veranderd: ik schrijf minder code met de hand, en **reviewen wat de agent schreef** kost me nu de meeste tijd, omdat het veel vaker goed lijkt dan het is.",
    "Naast mijn werk speel ik basgitaar en schaak, reis ik graag en leer ik Koreaans.",
  ],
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
