import { shortVersion } from "../../career";
import { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "I build Tikkie Business, and before that I taught computer science to **500 students**.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
  story: [
    "The day after I graduated, a secondary school emailed me: their students had gone **months without a computer science teacher**. I said yes and taught there until the summer.",
    "Schools weren't new to me: during my master's I co-founded **Bitsized**, where students wrote and ran code in the browser.",
    "After that summer I went travelling, and in March 2026 I joined **Tikkie Business** as a software engineer.",
    "Coding agents have changed my job: I write less code by hand, and what takes me longest now is **reviewing what the agent wrote**, because it looks right far more often than it is right.",
    "Outside work I play bass guitar and chess, I love to travel, and I'm learning Korean.",
  ],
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
