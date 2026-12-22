import { render, screen, within } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import type { Entry } from "../../i18n/career";
import Timeline from "./Timeline";

const base = { current: false, hasThesis: false, skills: [], text: "" } as const;
const entries: Entry[] = [
  { ...base, id: "tikkie", title: "First title", subtitle: "First subtitle", startDate: "Jan 2024", endDate: "Feb 2024" },
  { ...base, id: "bsc", title: "Second title", subtitle: "Second subtitle", startDate: "Jan 2020", endDate: "Feb 2020" },
];

function show(data: Entry[], lead?: "title" | "subtitle") {
  return render(
    <LanguageProvider>
      <Timeline data={data} {...(lead ? { lead } : {})}>
        <p>after the list</p>
      </Timeline>
    </LanguageProvider>,
  );
}

test("renders nothing for an empty list, even with children", () => {
  const { container } = show([]);
  expect(container).toBeEmptyDOMElement();
});

test("lists one article per entry in order, led by the title, then the children", () => {
  show(entries);
  const articles = screen.getAllByRole("article");
  expect(articles).toHaveLength(2);
  expect(within(articles[0]!).getByRole("heading").textContent).toBe("First title");
  expect(within(articles[1]!).getByRole("heading").textContent).toBe("Second title");
  expect(screen.getByText("after the list")).toBeInTheDocument();
});

test("leads with the subtitle when asked", () => {
  show(entries, "subtitle");
  expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
    "First subtitle",
    "Second subtitle",
  ]);
});
