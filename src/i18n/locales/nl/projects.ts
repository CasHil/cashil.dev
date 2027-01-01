import { LESSON_COUNT } from "../../projects";
import type { ProjectsTranslations } from "../../types";

export const nlProjects: ProjectsTranslations = {
  title: "Projecten",
  intro: "Dit heb ik zelf gebouwd. Bij elk project kun je het resultaat of de code bekijken.",
  site: "Naar de site",
  code: "Bekijk de code",
  items: {
    doubletake: {
      name: "Doubletake",
      text: "Filmt een webapp voor en na elke wijziging, zodat je ziet of die goed is.",
    },
    blog: {
      name: "Blog",
      text: "Wat werkt en wat misgaat als AI de code schrijft.",
    },
    lessons: {
      name: "Informaticalessen",
      text: `${LESSON_COUNT} gratis lessen informatica voor havo en vwo.`,
    },
    olafRs: {
      name: "olaf-rs",
      text: "Herkent een nummer aan een paar seconden geluid. Olaf van Joren Six, in Rust.",
    },
    fractals: {
      name: "Fractal Drawer",
      text: "Bouw zelf vijf beroemde fractals, zoom in en speel ermee.",
    },
    cashilDev: {
      name: "cashil.dev",
      text: "Deze site. Mijn cv-pdf komt uit dezelfde teksten.",
    },
    slidevBrand: {
      name: "Slidev-huisstijl",
      text: "Mijn ontwerp voor slides, met een woordlimiet per slide.",
    },
    target: {
      name: "tARget",
      text: "Een AR-game, gemaakt aan de KTH: schiet raketten op doelen in je eigen kamer.",
    },
  },
};
