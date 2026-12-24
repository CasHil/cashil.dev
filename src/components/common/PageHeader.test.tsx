import { render, screen } from "@testing-library/react";
import { actionRow, pageLead } from "./links";
import PageHeader from "./PageHeader";

test("a header with only a title has no intro or actions", () => {
  const { container } = render(<PageHeader title="Work" />);
  expect(screen.getByRole("heading", { level: 1, name: "Work" })).toBeTruthy();
  expect(container.querySelectorAll("p")).toHaveLength(0);
  expect(container.querySelector(".space-y-6")).toBeNull();
});

test("an intro alone shows the lead paragraph and no action row", () => {
  const { container } = render(<PageHeader title="Work" intro="What I did" />);
  const lead = screen.getByText("What I did");
  expect(lead.className).toContain(pageLead);
  expect(container.querySelector(`[class="${actionRow}"]`)).toBeNull();
});

test("actions alone show the action row and no lead paragraph", () => {
  const { container } = render(<PageHeader title="Work" actions={<button type="button">Go</button>} />);
  const button = screen.getByRole("button", { name: "Go" });
  expect(button.parentElement?.className).toBe(actionRow);
  expect(container.querySelectorAll("p")).toHaveLength(0);
});

test("screenOnly hides the header in print, and the default does not", () => {
  const { container, rerender } = render(<PageHeader title="Work" />);
  expect(container.firstElementChild?.className).not.toContain("print:hidden");
  rerender(<PageHeader title="Work" screenOnly />);
  expect(container.firstElementChild?.className).toContain("print:hidden");
});
