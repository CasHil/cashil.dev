import { shortVersion } from "../../career";
import { IntroTranslations } from "../../types";
import { enDates } from "./dates";

export const enIntro: IntroTranslations = {
  heroTitle: "I build Tikkie Business, and I still teach: first **500 students**, now my colleagues.",
  heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
  story: [
    "The day after I graduated, a secondary school emailed me: their students had gone **months without a computer science teacher**. I said yes and taught their 200 students until the summer.",
    "I missed hands-on engineering, though, so after some time travelling I joined **Tikkie Business** in March 2026.",
    "Coding agents have changed my job: I write less code by hand, and what takes me longest now is **reviewing what the agent wrote**, because it looks right far more often than it is right.",
    "I still like teaching, so I bring it to work: I train my colleagues in **working with AI agents**.",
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
