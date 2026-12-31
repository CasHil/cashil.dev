import { act, renderHook } from "@testing-library/react";
import { ThemeProvider, useTheme } from "./ThemeContext";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  document.head.innerHTML = '<meta name="theme-color" content="#a9d8f5">';
});

test("a saved dark theme is used on first render", () => {
  localStorage.setItem("theme", "dark");
  const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
  expect(result.current.theme).toBe("dark");
});

test("an unknown saved value falls back to light", () => {
  localStorage.setItem("theme", "sepia");
  const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
  expect(result.current.theme).toBe("light");
});

test("toggling switches the page class, colour scheme, browser colour and saved value, and back", () => {
  const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');

  act(() => result.current.toggleTheme());
  expect(result.current.theme).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.style.colorScheme).toBe("dark");
  expect(meta?.getAttribute("content")).toBe("#3d2112");
  expect(localStorage.getItem("theme")).toBe("dark");

  act(() => result.current.toggleTheme());
  expect(result.current.theme).toBe("light");
  expect(root.classList.contains("dark")).toBe(false);
  expect(root.style.colorScheme).toBe("light");
  expect(meta?.getAttribute("content")).toBe("#a9d8f5");
  expect(localStorage.getItem("theme")).toBe("light");
});

test("useTheme outside its provider says what to wrap", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() => renderHook(() => useTheme())).toThrow("useTheme must be used within a ThemeProvider");
});
