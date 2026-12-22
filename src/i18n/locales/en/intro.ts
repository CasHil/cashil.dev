import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "I build Tikkie Business, and I still teach: first **500 students**, now my colleagues.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
  story: [
    "I'm a software engineer who likes explaining things as much as building them, so at TU Delft I also became a **fully qualified teacher**.",
    "The day after I graduated, a secondary school asked me to step in: their 250 students had gone **months without a computer science teacher**. I said yes, caught the exam classes up and made sure every one of them could finish school.",
    "But I missed building software, so after some time travelling I joined **Tikkie Business** in March 2026.",
    "Coding agents are changing how software gets built, so I use them every day and **train my colleagues** in working with AI.",
    "Outside work I play bass guitar and chess, and I'm learning Korean.",
  ],
  highlightsHeading: "Things I work on",
  highlights: {
    doubletake: {
      title: "Doubletake",
      text: "My open-source tool for checking pull requests: it films each change before and after, so you can approve it from your phone.",
      button: "View on GitHub",
    },
    blog: {
      title: "Blog",
      text: "What I learn about building software with AI agents, with the slides and every source.",
      button: "Read the blog",
    },
    lessons: {
      title: "Computer science lessons",
      text: "254 free lessons in Dutch for secondary schools, each with slides, a lesson plan and a worksheet.",
      button: "See the lessons",
    },
    fractals: {
      title: "Fractal Drawer",
      text: "Five famous fractals to build, zoom into and play with, each with its recipe, maths and history.",
      button: "Explore the fractals",
    },
    olafRs: {
      title: "olaf-rs",
      text: "Olaf, Joren Six's audio fingerprinting tool, rewritten in Rust. Try it in your browser: it names a recording from a few seconds of sound.",
      button: "Try the demo",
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
