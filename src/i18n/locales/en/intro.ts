import { shortVersion } from "../../career";
import type { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "I taught **500 students**. Now I build Tikkie Business and teach colleagues to use AI.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
  story: [
    "I'm a software engineer who likes explaining as much as building, so at TU Delft I became a **fully qualified teacher** and taught my first 250 students.",
    "The day after I graduated, a secondary school asked me to take on 250 more, who had gone **months without a computer science teacher**. I said yes, caught the exam classes up, and every student passed computer science.",
    "But I missed building software, so after travelling I joined ABN AMRO's **Tikkie Business**, where companies send payment requests.",
    "Coding agents are changing how software gets built, so I use them every day and **train my colleagues** in working with AI.",
    "Outside work I play bass guitar and chess, and I'm learning Korean.",
  ],
  highlightsHeading: "Things I work on",
  highlights: {
    doubletake: {
      title: "Doubletake",
      text: "My open-source tool that films a web app before and after every change, so you can see for yourself whether it's right.",
      button: "View on GitHub",
    },
    blog: {
      title: "Blog",
      text: "AI agents write code faster than we can check it. I write about what works and what goes wrong, with every source.",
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
      text: "Like a small Shazam in your browser: it names a recording from a few seconds of sound. Joren Six's Olaf, rewritten in Rust.",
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
