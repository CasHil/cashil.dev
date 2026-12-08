import { WorkExperienceTranslations } from "../../types";

export const nlExperience: WorkExperienceTranslations = {
  title: "Werkervaring",
  intro:
    "Ik bouw aan Tikkie Zakelijk, en daarvoor gaf ik informatica, richtte ik Bitsized mee op en werkte ik tijdens mijn studie parttime als developer.",
  to: "tot",
  items: [
    {
      title: "Tikkie Zakelijk (ABN AMRO)",
      subtitle: "Software engineer, via het talentprogramma van Harvest",
      startDate: "mrt 2026",
      endDate: "nu",
      current: true,
      text: "Ik bouw aan Tikkie Zakelijk, het webportaal waarmee bedrijven hun betaalverzoeken beheren, vooral aan de frontend.\nIk train collega's in het **werken met AI**.",
      skills: ["TypeScript", "React", "AWS", "Java", "Kotlin"],
    },
    {
      title: "CSG De Lage Waard",
      subtitle: "Docent informatica, parttime",
      startDate: "feb 2025",
      endDate: "jul 2025",
      text: "Ik gaf 10 klassen les, **200 leerlingen** in totaal: algoritmen, digitale logica, computerarchitectuur en webontwikkeling.\nIk schreef het nieuwe programma van toetsing en afsluiting (PTA) met alle toetsen, en begeleidde twee profielwerkstukken.\nAlle leerlingen haalden een voldoende voor informatica.",
      skills: [],
      link: { label: "Mijn informaticalessen, gratis online", url: "https://informatica.cashil.dev" },
    },
    {
      title: "Bitsized",
      subtitle: "Medeoprichter",
      startDate: "jan 2023",
      endDate: "feb 2025",
      text: "Ik richtte een webplatform mee op waarop middelbare scholieren **code schreven en draaiden in de browser**.\nIk bouwde de frontend in Vue.js op Meteor en bedacht met docenten hoe je foutmeldingen uitlegt aan beginners.",
      skills: ["Vue.js", "Meteor", "JavaScript", "MongoDB"],
    },
    {
      title: "Netcompany",
      subtitle: "Softwareanalist en consultant, parttime (twee dagen per week)",
      startDate: "sep 2021",
      endDate: "jun 2022",
      text: "Ik ontwikkelde applicaties voor twee Nederlandse onderwijsfondsen: het Vervangingsfonds en het Participatiefonds.\nIk bouwde een overheidswebsite die laat zien hoe je een huis of gebouw duurzamer maakt.",
      skills: ["C#", ".NET", "React", "TypeScript"],
    },
    {
      title: "Bexter",
      subtitle: "Softwareontwikkelaar, daarna frontend developer, parttime (twee dagen per week)",
      startDate: "sep 2019",
      endDate: "mei 2021",
      text: "Ik werkte aan de backend van TrackOnline, waarmee bedrijven assets als containers en dollies volgen, in C# en .NET.\nIk bouwde en onderhield de drie websites van Bexter in Nuxt.js, en bouwde met het marketingteam nieuwe campagnes.",
      skills: ["C#", ".NET", "Nuxt.js", "Vue.js", "JavaScript"],
    },
  ],
};
