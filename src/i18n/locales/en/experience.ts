import { WorkExperienceTranslations } from "../../types";

export const enExperience: WorkExperienceTranslations = {
  title: "Work experience",
  intro:
    "I build Tikkie Business at ABN AMRO, after teaching computer science, co-founding Bitsized and working part-time as a developer during my studies.",
  to: "to",
  items: [
    {
      title: "Tikkie Business (ABN AMRO)",
      subtitle: "Software engineer, via the Harvest talent programme",
      startDate: "Mar 2026",
      endDate: "now",
      current: true,
      text: "I build Tikkie Business, the web portal companies use to manage payment requests, mostly on the frontend.\nI train colleagues in **working with AI**.",
      skills: ["TypeScript", "React", "AWS", "Java", "Kotlin"],
    },
    {
      title: "CSG De Lage Waard",
      subtitle: "Computer science teacher, part-time",
      startDate: "Feb 2025",
      endDate: "Jul 2025",
      text: "I taught 10 classes, **200 students** in all: algorithms, digital logic, computer architecture and web development.\nI designed the new programme of tests and examinations (PTA), wrote all its tests and supervised two final-year projects.\nEvery student passed computer science.",
      skills: [],
      link: { label: "My computer science lessons, free online", url: "https://informatica.cashil.dev" },
    },
    {
      title: "Bitsized",
      subtitle: "Co-founder",
      startDate: "Jan 2023",
      endDate: "Feb 2025",
      text: "I co-founded a web platform where secondary-school students **wrote and ran code in the browser**.\nI built the frontend in Vue.js on Meteor and worked with teachers on how to explain errors to beginners.",
      skills: ["Vue.js", "Meteor", "JavaScript", "MongoDB"],
    },
    {
      title: "Netcompany",
      subtitle: "Software analyst and consultant, part-time (two days a week)",
      startDate: "Sep 2021",
      endDate: "Jun 2022",
      text: "I developed applications for two Dutch education funds, Vervangingsfonds and Participatiefonds.\nI built a government website that shows how to make a house or building more sustainable.",
      skills: ["C#", ".NET", "React", "TypeScript"],
    },
    {
      title: "Bexter",
      subtitle: "Software developer, then frontend developer, part-time (two days a week)",
      startDate: "Sep 2019",
      endDate: "May 2021",
      text: "I worked on the backend of TrackOnline, which tracks assets such as containers and dollies, in C# and .NET.\nI built and maintained Bexter's three websites in Nuxt.js, and built new campaigns with the marketing team.",
      skills: ["C#", ".NET", "Nuxt.js", "Vue.js", "JavaScript"],
    },
  ],
};
