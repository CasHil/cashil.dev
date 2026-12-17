import { roleEntries } from "../../career";
import { WorkExperienceTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlExperience: WorkExperienceTranslations = {
  title: "Werkervaring",
  intro:
    "Ik bouw aan Tikkie Zakelijk, en daarvoor gaf ik informatica, richtte ik Bitsized mee op en werkte ik tijdens mijn studie parttime als developer.",
  to: nlDates.to,
  items: roleEntries(
    {
      tikkie: {
        title: "Tikkie Zakelijk (ABN AMRO)",
        subtitle: "Software engineer, via het talentprogramma van Harvest",
        text: "Ik bouwde meerdere pagina's van het vernieuwde portaal van Tikkie Zakelijk, waar bedrijven hun betaalverzoeken beheren.\nIk train collega's in het **werken met AI**.",
      },
      lageWaard: {
        title: "CSG De Lage Waard",
        subtitle: "Docent informatica, parttime",
        text: "Ik gaf 10 klassen les, **250 leerlingen** in totaal: algoritmen, digitale logica, computerarchitectuur en webontwikkeling.\nIk schreef het nieuwe programma van toetsing en afsluiting (PTA) met alle toetsen en begeleidde twee profielwerkstukken.\nAlle leerlingen haalden een voldoende voor informatica.",
        linkLabel: "Mijn informaticalessen, gratis online",
      },
      bitsized: {
        title: "Bitsized",
        subtitle: "Medeoprichter",
        text: "Ik richtte een webplatform mee op waarop middelbare scholieren **code schreven en draaiden in de browser**.\nIk bouwde de frontend in Vue.js op Meteor en bedacht met docenten hoe je foutmeldingen uitlegt aan beginners.",
      },
      netcompany: {
        title: "Netcompany",
        subtitle: "Softwareanalist en consultant, parttime (twee dagen per week)",
        text: "Ik ontwikkelde applicaties voor twee Nederlandse onderwijsfondsen: het Vervangingsfonds en het Participatiefonds.\nIk bouwde een overheidswebsite die laat zien hoe je een huis of gebouw duurzamer maakt.",
      },
      bexter: {
        title: "Bexter",
        subtitle: "Softwareontwikkelaar, daarna frontendontwikkelaar, parttime (twee dagen per week)",
        text: "Ik werkte aan de backend van TrackOnline, waarmee bedrijven assets als containers en dollies volgen, in C# en .NET.\nIk bouwde en onderhield de drie websites van Bexter in Nuxt.js, en bouwde met het marketingteam nieuwe campagnes.",
      },
    },
    nlDates,
  ),
};
