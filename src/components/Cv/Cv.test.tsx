import { render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import Cv from "./Cv";

const { cv, education, workExperience } = translations.en;
const plain = (text: string) => text.replaceAll("\u00a0", " ").replaceAll("\u2019", "'").replaceAll("**", "");

function section(heading: string) {
  render(
    <LanguageProvider>
      <Cv />
    </LanguageProvider>,
  );
  const region = screen.getByRole("region", { name: heading });
  return {
    titles: within(region).getAllByRole("heading", { level: 4 }).map((title) => plain(title.textContent)),
    bullets: within(region).getAllByRole("listitem").map((bullet) => plain(bullet.textContent)),
    text: plain(region.textContent),
  };
}

test("the experience section lists every role with its employer, dates and lines", () => {
  const { titles, bullets, text } = section(cv.experienceHeading);
  expect(titles).toEqual(workExperience.items.map((role) => plain(role.title)));
  expect(bullets).toEqual(workExperience.items.flatMap((role) => plain(role.text).split("\n")));
  for (const role of workExperience.items) {
    expect(text).toContain(`${plain(role.subtitle)}${role.startDate} ${workExperience.to} ${role.endDate}`);
  }
});

test("the education section lists every degree, and the thesis under the degree it belongs to", () => {
  const { titles, bullets } = section(cv.educationHeading);
  expect(titles).toEqual(education.items.map((degree) => plain(degree.subtitle)));
  expect(bullets).toEqual(
    education.items.flatMap((degree) => [
      ...plain(degree.text).split("\n"),
      ...(degree.hasThesis ? [plain(education.thesis.cvLine)] : []),
    ]),
  );
});

test("the email address on the CV opens a new message", () => {
  render(
    <LanguageProvider>
      <Cv />
    </LanguageProvider>,
  );
  expect(screen.getByRole("link", { name: "hello@cashil.dev" })).toHaveAttribute("href", "mailto:hello@cashil.dev");
});
