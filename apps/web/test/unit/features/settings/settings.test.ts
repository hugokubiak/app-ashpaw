import { describe, expect, test } from "vitest";
import { DEFAULT_PREFERENCES } from "../src/data/entity/preferences";
import { DEFAULT_SETTINGS } from "../src/data/entity/settings";
import { preparePreferences } from "../src/utils/preferences.utils";
import { prepareSettings } from "../src/utils/settings.utils";

const BROKEN = [null, undefined, 42, "texte", [], {}, { mode: 3, theme: "rose", animations: null }];

describe("prepareSettings", () => {
  test.each(BROKEN.map((value) => [value]))("%j redonne les défauts", (value) => {
    expect(prepareSettings(value)).toEqual(DEFAULT_SETTINGS);
  });

  test("garde ce qui est lisible, champ par champ", () => {
    expect(prepareSettings({ mode: "quality", keepLighterOriginal: "oui", inconnu: 1 })).toEqual({
      ...DEFAULT_SETTINGS,
      mode: "quality",
    });
    expect(prepareSettings({ keepLighterOriginal: false, animations: "always" })).toEqual({
      ...DEFAULT_SETTINGS,
      keepLighterOriginal: false,
      animations: "always",
    });
  });
});

describe("preparePreferences", () => {
  test.each(BROKEN.map((value) => [value]))("%j redonne les défauts", (value) => {
    expect(preparePreferences(value, ["/a"])).toEqual(DEFAULT_PREFERENCES);
  });

  test("un écran qui n'existe plus est oublié", () => {
    const stored = { theme: "dark", mode: "quality", lastScreen: "/ancien" };
    expect(preparePreferences(stored, ["/a"])).toEqual({
      theme: "dark",
      mode: "quality",
      lastScreen: null,
    });
    expect(preparePreferences({ lastScreen: "/a" }, ["/a"]).lastScreen).toBe("/a");
  });
});
