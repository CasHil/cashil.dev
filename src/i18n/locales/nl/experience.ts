import { roleEntries } from "../../career";
import type { WorkExperienceTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlExperience: WorkExperienceTranslations = {
  title: "Werkervaring",
  intro:
    "Ik bouw aan Tikkie Zakelijk. Eerder gaf ik informatica, was ik medeoprichter van Bitsized en werkte ik tijdens mijn studie parttime als developer.",
  to: nlDates.to,
  items: roleEntries(
    {
      tikkie: {
        title: "Tikkie Zakelijk (ABN AMRO)",
        subtitle: "Software engineer, via het talentprogramma van Harvest",
        text: "Ik bouw aan Tikkie Zakelijk, het portaal waarin bedrijven hun betaalverzoeken beheren, van vernieuwde pagina's tot de backend erachter.\nIk denk mee over de roadmap en verbeter steeds de manier waarop ons team werkt.\nIk train collega's in het **werken met AI**.",
      },
      lageWaard: {
        title: "CSG De Lage Waard",
        subtitle: "Docent informatica, parttime",
        text: "Ik gaf informatica aan 10 klassen, samen **250 leerlingen**, van algoritmen tot webontwikkeling.\nIk schreef het nieuwe programma van toetsing en afsluiting (PTA) met alle toetsen en begeleidde twee profielwerkstukken.\nAlle leerlingen haalden een voldoende voor informatica.",
        linkLabel: "Mijn informaticalessen, gratis online",
      },
      bitsized: {
        title: "Bitsized",
        subtitle: "Medeoprichter",
        text: "Ik zette met anderen een webplatform op waarop middelbare scholieren **code schreven en draaiden in de browser**.\nIk bouwde de frontend in Vue.js op Meteor en bedacht met docenten hoe je foutmeldingen uitlegt aan beginners.",
      },
      netcompany: {
        title: "Netcompany",
        subtitle: "Softwareconsultant, parttime",
        text: "Ik ontwikkelde applicaties voor twee Nederlandse onderwijsfondsen: het Vervangingsfonds en het Participatiefonds.\nIk bouwde een overheidswebsite die laat zien hoe je een huis of gebouw duurzamer maakt.",
      },
      bexter: {
        title: "Bexter",
        subtitle: "Softwareontwikkelaar, parttime",
        text: "Ik werkte aan de backend van TrackOnline, waarmee bedrijven assets als containers en dollies volgen, in C# en .NET.\nIk bouwde en onderhield de drie websites van Bexter in Nuxt.js, en maakte met het marketingteam nieuwe campagnes.",
      },
    },
    nlDates,
  ),
};
