import { shortVersion } from "../../career";
import { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "I build Tikkie Business, and I still teach: first **500 students**, now my colleagues.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
  story: [
    "The day after I graduated, a secondary school emailed me: their students had gone **months without a computer science teacher**. I said yes and taught all 250 of them until the summer.",
    "But I missed building software, so after some time travelling I joined **Tikkie Business** in March 2026.",
    "Coding agents are changing how software gets built, so I keep up on purpose: I use them daily, and on my blog I show why **the fastest teams built their checks first**.",
    "I still like teaching, so I train colleagues in working with AI agents and gave my team **a talk on agentic engineering**.",
    "Outside work I play bass guitar and chess, and I'm learning Korean.",
  ],
  highlightsHeading: "Things I work on",
  highlights: {
    blog: {
      title: "Blog",
      text: "What I learn about building software with AI agents, with the slides and every source.",
      button: "Read the blog",
      alt: "A figure from the blog: types, lint rules and agent notes, from strongest to weakest check",
    },
    lessons: {
      title: "Computer science lessons",
      text: "254 free lessons in Dutch for secondary schools, each with slides, a lesson plan and a worksheet.",
      button: "See the lessons",
      alt: "A slide from a Dutch lesson on binary search",
    },
  },
  workHeading: "The short version",
  timeline: shortVersion(
    [
      { from: ["tikkie"], what: "Software engineer at Tikkie Business (ABN AMRO)" },
      { from: ["lageWaard"], what: "Computer science teacher at CSG De Lage Waard" },
      { from: ["bitsized"], what: "Co-founder of Bitsized" },
      { from: ["mscComputerScience", "mscEducation"], what: "Two master's degrees at TU Delft: computer science and teaching it" },
      { from: ["bexter", "netcompany"], what: "Part-time developer at Bexter and Netcompany" },
      { from: ["bsc"], what: "Bachelor's in Computer Science and Engineering at TU Delft" },
    ],
    enDates,
  ),
  workLink: "Full work experience",
};
