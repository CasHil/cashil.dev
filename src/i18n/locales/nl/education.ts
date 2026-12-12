import { degreeEntries } from "../../career";
import { EducationTranslations } from "../../types";
import { nlDates } from "./dates";

export const nlEducation: EducationTranslations = {
  title: "Opleiding",
  intro: "Een bachelor Computer Science and Engineering en twee masters aan de TU Delft: informatica en de lerarenopleiding informatica.",
  thesis: {
    heading: "Masterscriptie",
    title:
      "Debugging the Divide: Exploring Men's and Women's Motivations and Engagement in Computer Science MOOCs",
    meta: "TU Delft, 2024",
    cvLine:
      "Scriptie: Debugging the Divide, over motivatie en betrokkenheid in online informaticacursussen.",
    paragraphs: [
      "Ik combineerde inschrijfenquêtes met clickstreamdata van vier online cursussen van de TU Delft. Vrouwen schreven zich vaker in **voor hun carrière, mannen uit interesse**, en mannen maakten de cursus vaker af. De reden van inschrijving voorspelde niet hoe actief iemand meedeed.",
    ],
    repositoryLink: "https://repository.tudelft.nl/record/uuid:f4aceeec-5947-4578-834c-4bb43288c91a",
    repositoryText: "Lees de scriptie bij de TU Delft",
  },
  items: degreeEntries(
    {
      mscEducation: {
        title: "Technische Universiteit Delft",
        subtitle: "MSc Science Education and Communication, richting informatica",
        text: "Met de **eerstegraads lesbevoegdheid** informatica en een semester lesgeven aan 125 leerlingen op het Stanislascollege.",
      },
      mscComputerScience: {
        title: "Technische Universiteit Delft",
        subtitle: "MSc Computer Science",
        text: "Specialisatie data science, met vakken in softwarearchitectuur en gedistribueerde systemen.\nEen uitwisselingssemester aan de KTH in Stockholm, met vakken in mens-computerinteractie en UX-design.\nStudentlid van de opleidingscommissie van de bachelor, en secretaris van Valerius, de muziekvereniging van Sint Jansbrug.",
      },
      bsc: {
        title: "Technische Universiteit Delft",
        subtitle: "BSc Computer Science and Engineering",
        text: "Vakken in algoritmen, software engineering, machine learning, computernetwerken, databases en wiskunde.\nSpecialisatie in data: big data processing, data mining en computational intelligence.\nMinor onderwijs, met een semester lesgeven aan 125 leerlingen op Pieter Groen in Katwijk.",
      },
    },
    nlDates,
  ),
};
