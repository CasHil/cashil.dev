import { act, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import CopyEmail from "./CopyEmail";
import { EMAIL } from "./links";

function renderButton() {
  return render(
    <LanguageProvider>
      <CopyEmail />
    </LanguageProvider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

test("the copy button says Copied, then goes back to Copy two seconds later", async () => {
  vi.useFakeTimers();
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  renderButton();
  await act(async () => {
    fireEvent.click(screen.getByRole("button"));
  });
  expect(writeText).toHaveBeenCalledWith(EMAIL);
  expect(screen.getByRole("button").dataset["copied"]).toBe("true");
  expect(screen.getByRole("status").textContent).toBe("Copied");
  expect(screen.queryByText("Copy")).toBeNull();
  const copiedLabel = screen.getByText("Copied", { selector: ".label-in" });
  expect(copiedLabel.className).toBe("label-in text-text-primary");
  await act(async () => {
    vi.advanceTimersByTime(1999);
  });
  expect(screen.getByRole("status").textContent).toBe("Copied");
  await act(async () => {
    vi.advanceTimersByTime(1);
  });
  expect(screen.getByRole("status").textContent).toBe("");
  const copyLabel = screen.getByText("Copy");
  expect(copyLabel.className).toBe("label-in ");
  expect(copyLabel).not.toBe(copiedLabel);
  expect(screen.getByRole("button").dataset["copied"]).toBe("false");
});

test("the copy and check icons carry the classes that swap and draw them", () => {
  const { container } = renderButton();
  const icons = Array.from(container.querySelectorAll("svg")).map((svg) => [svg.getAttribute("class"), svg.getAttribute("stroke-width")]);
  expect(icons).toEqual([
    ["copy-icon absolute inset-0 h-5 w-5 copy-icon-copy", "2"],
    ["copy-icon absolute inset-0 h-5 w-5 copy-icon-check text-text-primary", "2.5"],
  ]);
});
