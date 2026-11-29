import { SystemBarsStyle } from "@capacitor/core";
import { describe, expect, it, vi } from "vitest";
import { APPEARANCE_PLUGIN, createNativeAppearance, systemBarsStyleFor } from "./system-bars";

type Theme = "system" | "light" | "dark";

function setup({
  native = true,
  plugins = ["SystemBars", APPEARANCE_PLUGIN],
  setStyle = async () => {},
  setTheme = async () => {},
}: {
  native?: boolean;
  plugins?: string[];
  setStyle?: (style: SystemBarsStyle) => Promise<void>;
  setTheme?: (options: { theme: Theme }) => Promise<void>;
} = {}) {
  const calls: string[] = [];
  const apply = createNativeAppearance({
    isNative: () => native,
    isPluginAvailable: (name) => plugins.includes(name),
    setStyle: async (style) => {
      calls.push(`style:${style}`);
      await setStyle(style);
    },
    loadAppearance: async () => ({
      plugin: {
        setTheme: async (options) => {
          calls.push(`theme:${options.theme}`);
          await setTheme(options);
        },
      },
    }),
  });
  return { apply, calls };
}

describe("systemBarsStyleFor", () => {
  it("maps the chosen screen mode to the status bar text style", () => {
    expect(systemBarsStyleFor("dark")).toBe(SystemBarsStyle.Dark);
    expect(systemBarsStyleFor("light")).toBe(SystemBarsStyle.Light);
    expect(systemBarsStyleFor("system")).toBe(SystemBarsStyle.Default);
  });
});

describe("createNativeAppearance", () => {
  it("styles the status bar and then tells the app shell the chosen mode", async () => {
    const { apply, calls } = setup();

    await apply("light");

    // Android SystemBars.setStyle 은 창 배경을 시스템 색으로 되돌린다 — 앱 셸에 알리는 것이 뒤에 와야 한다.
    expect(calls).toEqual([`style:${SystemBarsStyle.Light}`, "theme:light"]);
  });

  it("only styles the status bar on an older binary without the appearance plugin", async () => {
    const { apply, calls } = setup({ plugins: ["SystemBars"] });

    await expect(apply("dark")).resolves.toBeUndefined();

    expect(calls).toEqual([`style:${SystemBarsStyle.Dark}`]);
  });

  it("does nothing in the browser", async () => {
    const { apply, calls } = setup({ native: false });

    await apply("dark");

    expect(calls).toEqual([]);
  });

  it("still tells the app shell when styling the status bar fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { apply, calls } = setup({
      setStyle: async () => {
        throw new Error("no window");
      },
    });

    await apply("dark");

    expect(calls).toEqual([`style:${SystemBarsStyle.Dark}`, "theme:dark"]);
    warn.mockRestore();
  });

  it("swallows a failing appearance plugin call", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { apply } = setup({
      setTheme: async () => {
        throw new Error("not implemented");
      },
    });

    await expect(apply("light")).resolves.toBeUndefined();
    warn.mockRestore();
  });

  it("applies quick successive choices in order so the last choice wins", async () => {
    let releaseFirst = () => {};
    const firstStyle = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let count = 0;
    const { apply, calls } = setup({
      setStyle: () => (count++ === 0 ? firstStyle : Promise.resolve()),
    });

    const first = apply("dark");
    const second = apply("light");
    releaseFirst();
    await Promise.all([first, second]);

    expect(calls).toEqual([
      `style:${SystemBarsStyle.Dark}`,
      "theme:dark",
      `style:${SystemBarsStyle.Light}`,
      "theme:light",
    ]);
  });
});
