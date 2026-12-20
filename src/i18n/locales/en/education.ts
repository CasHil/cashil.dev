import { degreeEntries } from "../../career";
import type { EducationTranslations } from "../../types";
import { enDates } from "./dates";

export const enEducation: EducationTranslations = {
  title: "Education",
  intro: "A bachelor's in Computer Science and Engineering, a master's in computer science and a teaching master's, all from TU Delft.",
  thesis: {
    heading: "Master's thesis",
    title:
      "Debugging the Divide: Exploring Men's and Women's Motivations and Engagement in Computer Science MOOCs",
    meta: "TU Delft, 2024",
    cvLine:
      "Thesis: Debugging the Divide, on motivation and engagement in online computer science courses.",
    paragraphs: [
      "I combined enrolment surveys with clickstream data from four TU Delft online courses. Women more often enrolled **for their career, men out of interest**, and men finished more often. The reason for enrolling didn't predict engagement.",
    ],
    repositoryLink: "https://repository.tudelft.nl/record/uuid:f4aceeec-5947-4578-834c-4bb43288c91a",
    repositoryText: "Read the thesis at TU Delft",
  },
  items: degreeEntries(
    {
      mscEducation: {
        title: "Delft University of Technology",
        subtitle: "MSc Science Education and Communication, Computer Science track",
        text: "With the **first-degree (eerstegraads) teaching qualification**, and a semester teaching 150 students at Stanislascollege.",
      },
      mscComputerScience: {
        title: "Delft University of Technology",
        subtitle: "MSc Computer Science",
        text: "Data science track, with courses in software architecture and distributed systems.\nAn exchange semester at KTH in Stockholm, with courses in human-computer interaction and UX design.\nStudent member of the bachelor's Board of Studies, and secretary of Valerius, the music association of Sint Jansbrug.",
      },
      bsc: {
        title: "Delft University of Technology",
        subtitle: "BSc Computer Science and Engineering",
        text: "Courses in algorithms, software engineering, machine learning, computer networks, databases and mathematics.\nData track: big data processing, data mining and computational intelligence.\nA minor in education, with a semester teaching 100 students at Pieter Groen in Katwijk.",
      },
    },
    enDates,
  ),
};
