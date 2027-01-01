import { LESSON_COUNT } from "../../projects";
import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "Software engineer who teaches",
  heroLead: "I taught 500 students. Now I build Tikkie Business and teach colleagues to use AI.",
  highlightsHeading: "Things I work on",
  highlights: {
    doubletake: {
      title: "Doubletake",
      text: "My open-source tool that films a web app before and after every change, so you can see for yourself whether it's right.",
    },
    blog: {
      title: "Blog",
      text: "AI agents write code faster than we can check it. I write about what works and what goes wrong, with every source.",
    },
    lessons: {
      title: "Computer science lessons",
      text: `${LESSON_COUNT} free lessons in Dutch for secondary schools, each with slides, a lesson plan and a worksheet.`,
    },
    olafRs: {
      title: "olaf-rs",
      text: "Like a small Shazam in your browser: it names a recording from a few seconds of sound. Joren Six's Olaf, rewritten in Rust.",
    },
  },
  projectsLink: "All my projects",
  workHeading: "The short version",
  timeline: shortVersion(
    [
      { from: ["tikkie"], what: "Software engineer at Tikkie Business (ABN AMRO)" },
      { from: ["lageWaard"], what: "Computer science teacher at CSG De Lage Waard" },
      { from: ["bitsized"], what: "Co-founder of Bitsized" },
      { from: ["mscComputerScience", "mscEducation"], what: "Master's in computer science and a teaching master's at TU Delft" },
      { from: ["bexter", "netcompany"], what: "Part-time developer at Bexter and Netcompany" },
      { from: ["bsc"], what: "Bachelor's in Computer Science and Engineering at TU Delft" },
    ],
    enDates,
  ),
  workLink: "Full work experience",
};
