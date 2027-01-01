import { LESSON_COUNT } from "../../projects";
import type { ProjectsTranslations } from "../../types";

export const enProjects: ProjectsTranslations = {
  title: "Projects",
  intro: "Things I built myself, each with a link to try it or read the code.",
  site: "Visit the site",
  code: "See the code",
  items: {
    doubletake: {
      name: "Doubletake",
      text: "Films a web app before and after every change, so you see whether it's right.",
    },
    blog: {
      name: "Blog",
      text: "What works and what goes wrong when AI writes the code.",
    },
    lessons: {
      name: "Computer science lessons",
      text: `${LESSON_COUNT} free lessons in Dutch for secondary schools.`,
    },
    olafRs: {
      name: "olaf-rs",
      text: "Names a song from a few seconds of sound. Joren Six's Olaf, in Rust.",
    },
    fractals: {
      name: "Fractal Drawer",
      text: "Five famous fractals to build, zoom into and play with.",
    },
    cashilDev: {
      name: "cashil.dev",
      text: "This site. My PDF CV is made from the same words.",
    },
    slidevBrand: {
      name: "Slidev brand",
      text: "My slide design, with a word limit for every slide.",
    },
    target: {
      name: "tARget",
      text: "An AR game made at KTH: shoot missiles at targets in your own room.",
    },
  },
};
