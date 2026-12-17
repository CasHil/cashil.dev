import { roleEntries } from "../../career";
import { WorkExperienceTranslations } from "../../types";
import { enDates } from "./dates";

export const enExperience: WorkExperienceTranslations = {
  title: "Work experience",
  intro:
    "I build Tikkie Business at ABN AMRO, after teaching computer science, co-founding Bitsized and working part-time as a developer during my studies.",
  to: enDates.to,
  items: roleEntries(
    {
      tikkie: {
        title: "Tikkie Business (ABN AMRO)",
        subtitle: "Software engineer, via the Harvest talent programme",
        text: "I built several pages of the redesigned Tikkie Business portal, where companies manage their payment requests.\nI train colleagues in **working with AI**.",
      },
      lageWaard: {
        title: "CSG De Lage Waard",
        subtitle: "Computer science teacher, part-time",
        text: "I taught 10 classes, **250 students** in all: algorithms, digital logic, computer architecture and web development.\nI designed the new programme of tests and examinations (PTA), wrote all its tests and supervised two final-year projects.\nEvery student passed computer science.",
        linkLabel: "My computer science lessons, free online",
      },
      bitsized: {
        title: "Bitsized",
        subtitle: "Co-founder",
        text: "I co-founded a web platform where secondary-school students **wrote and ran code in the browser**.\nI built the frontend in Vue.js on Meteor and worked with teachers on how to explain errors to beginners.",
      },
      netcompany: {
        title: "Netcompany",
        subtitle: "Software analyst and consultant, part-time (two days a week)",
        text: "I developed applications for two Dutch education funds, Vervangingsfonds and Participatiefonds.\nI built a government website that shows how to make a house or building more sustainable.",
      },
      bexter: {
        title: "Bexter",
        subtitle: "Software developer, then frontend developer, part-time (two days a week)",
        text: "I worked on the backend of TrackOnline, which tracks assets such as containers and dollies, in C# and .NET.\nI built and maintained Bexter's three websites in Nuxt.js, and built new campaigns with the marketing team.",
      },
    },
    enDates,
  ),
};
