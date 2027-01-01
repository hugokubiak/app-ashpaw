import { describe, expect, test } from "vitest";
import { DEFAULT_MODE, MODES } from "../../src/mode/mode";
import {
  IMAGE_PRESETS,
  OVERRIDE_RANGES,
  VIDEO_LEVELS,
  VIDEO_PRESETS,
  prepareImageOverrides,
  prepareVideoOverrides,
  resolveImagePreset,
  resolveVideoPreset,
} from "../../src/mode/presets";
import { err, ok } from "../../src/result";

// Seul test qui recopie les valeurs : il les compare à la spécification.
describe("valeurs de la spécification", () => {
  test("trois modes, équilibré par défaut", () => {
    expect(MODES).toEqual(["quality", "balanced", "performance"]);
    expect(DEFAULT_MODE).toBe("balanced");
  });

  test("images", () => {
    expect(IMAGE_PRESETS).toEqual({
      quality: { quality: 90, effort: 5, maxDimension: null },
      balanced: { quality: 78, effort: 4, maxDimension: null },
      performance: { quality: 60, effort: 4, maxDimension: 1920 },
    });
  });

  test("vidéos", () => {
    expect(VIDEO_PRESETS).toEqual({
      quality: { level: "high", maxShortSide: null, audioBitrate: 192_000 },
      balanced: { level: "medium", maxShortSide: null, audioBitrate: 128_000 },
      performance: { level: "low", maxShortSide: 1080, audioBitrate: 96_000 },
    });
  });
});

describe("chaque mode est plus léger que le précédent", () => {
  const pairs = MODES.slice(1).map((mode, index) => [MODES[index] ?? mode, mode] as const);

  test.each(pairs)("%s puis %s", (heavier, lighter) => {
    const images = [IMAGE_PRESETS[heavier], IMAGE_PRESETS[lighter]] as const;
    expect(images[1].quality).toBeLessThan(images[0].quality);
    expect(images[1].effort).toBeLessThanOrEqual(images[0].effort);
    expect(images[1].maxDimension ?? Infinity).toBeLessThanOrEqual(
      images[0].maxDimension ?? Infinity,
    );

    const videos = [VIDEO_PRESETS[heavier], VIDEO_PRESETS[lighter]] as const;
    expect(VIDEO_LEVELS.indexOf(videos[1].level)).toBeGreaterThan(
      VIDEO_LEVELS.indexOf(videos[0].level),
    );
    expect(videos[1].audioBitrate).toBeLessThan(videos[0].audioBitrate);
    expect(videos[1].maxShortSide ?? Infinity).toBeLessThanOrEqual(
      videos[0].maxShortSide ?? Infinity,
    );
  });
});

describe("resolve", () => {
  test.each(MODES)("%s sans surcharge rend le preset du mode", (mode) => {
    expect(resolveImagePreset(mode)).toEqual(IMAGE_PRESETS[mode]);
    expect(resolveVideoPreset(mode)).toEqual(VIDEO_PRESETS[mode]);
  });

  test("une surcharge ne change que son champ, et pas le preset partagé", () => {
    expect(resolveImagePreset("performance", { maxDimension: null })).toEqual({
      ...IMAGE_PRESETS.performance,
      maxDimension: null,
    });
    expect(resolveVideoPreset("balanced", { maxShortSide: 720 })).toEqual({
      ...VIDEO_PRESETS.balanced,
      maxShortSide: 720,
    });
    expect(IMAGE_PRESETS.performance.maxDimension).not.toBeNull();
    expect(VIDEO_PRESETS.balanced.maxShortSide).toBeNull();
  });
});

describe("prepareImageOverrides", () => {
  test("garde les champs valides et n'ajoute pas les absents", () => {
    expect(prepareImageOverrides({})).toEqual(ok({}));
    expect(prepareImageOverrides({ quality: undefined })).toStrictEqual(ok({}));
    expect(prepareImageOverrides({ quality: 0, effort: 6, maxDimension: null })).toEqual(
      ok({ quality: 0, effort: 6, maxDimension: null }),
    );
  });

  test.each(["quality", "effort", "maxDimension"] as const)("%s : bornes comprises", (field) => {
    const { min, max } = OVERRIDE_RANGES[field];
    expect(prepareImageOverrides({ [field]: min }).ok).toBe(true);
    expect(prepareImageOverrides({ [field]: max }).ok).toBe(true);
    const refused = err({ kind: "invalid-override", field });
    for (const value of [min - 1, max + 1, min + 0.5, NaN, Infinity, "50", true, {}]) {
      expect(prepareImageOverrides({ [field]: value })).toEqual(refused);
    }
  });

  test("null n'a de sens que pour la dimension", () => {
    expect(prepareImageOverrides({ quality: null }).ok).toBe(false);
    expect(prepareImageOverrides({ effort: null }).ok).toBe(false);
  });
});

describe("prepareVideoOverrides", () => {
  test("garde les champs valides et n'ajoute pas les absents", () => {
    expect(prepareVideoOverrides({})).toStrictEqual(ok({}));
    expect(
      prepareVideoOverrides({ level: "low", maxShortSide: null, audioBitrate: 64_000 }),
    ).toEqual(ok({ level: "low", maxShortSide: null, audioBitrate: 64_000 }));
  });

  test.each(["maxShortSide", "audioBitrate"] as const)("%s : bornes comprises", (field) => {
    const { min, max } = OVERRIDE_RANGES[field];
    expect(prepareVideoOverrides({ [field]: min }).ok).toBe(true);
    expect(prepareVideoOverrides({ [field]: max }).ok).toBe(true);
    const refused = err({ kind: "invalid-override", field });
    for (const value of [min - 1, max + 1, min + 0.5, NaN, "720"]) {
      expect(prepareVideoOverrides({ [field]: value })).toEqual(refused);
    }
  });

  test.each(["ultra", "", 1, null])("level refuse %s", (level) => {
    expect(prepareVideoOverrides({ level })).toEqual(
      err({ kind: "invalid-override", field: "level" }),
    );
  });
});
