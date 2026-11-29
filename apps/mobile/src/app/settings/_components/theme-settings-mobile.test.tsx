import { ThemeProvider } from "@mobile/components/theme-provider";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeSettingsMobile } from "./theme-settings-mobile";

vi.mock("@seed-design/react", (importOriginal) => importOriginal());

function fakeSystemColorScheme(dark: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("dark") ? dark : !dark,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function renderScreen() {
  return render(
    <ThemeProvider>
      <ThemeSettingsMobile />
    </ThemeProvider>
  );
}

const html = document.documentElement;

describe("ThemeSettingsMobile", () => {
  beforeEach(() => {
    window.localStorage.clear();
    html.className = "";
    fakeSystemColorScheme(false);
  });

  it("offers system, light and dark, with system chosen by default", () => {
    renderScreen();

    expect(screen.getByRole("radio", { name: /기기 설정에 맞추기/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: "밝게" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "어둡게" })).not.toBeChecked();
  });

  it("switches the screen to dark and remembers it on this device", () => {
    renderScreen();

    fireEvent.click(screen.getByRole("radio", { name: "어둡게" }));

    expect(screen.getByRole("radio", { name: "어둡게" })).toBeChecked();
    expect(html.classList.contains("dark")).toBe(true);
    expect(html.getAttribute("data-seed-user-color-scheme")).toBe("dark");
    expect(window.localStorage.getItem("seedbook.theme")).toBe("dark");
  });

  it("shows the saved choice", () => {
    window.localStorage.setItem("seedbook.theme", "light");

    renderScreen();

    expect(screen.getByRole("radio", { name: "밝게" })).toBeChecked();
  });
});
