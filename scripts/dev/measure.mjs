// Measures every mode on the test corpus: weight, time and quality (SSIM on luminance).
// Writes the results, the compressed files and a comparison page to calibration.
// Usage: npm run measure
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resample } from "../../packages/core/dist/image/resample.js";
import { MODES, NODE_IMAGE_KINDS } from "../../packages/core/dist/index.js";
import { compressImage } from "../../packages/core/dist/node.js";

const sharp = createRequire(new URL("../../packages/core/package.json", import.meta.url))("sharp");

const CORPUS = new URL("../../test/corpus/files/", import.meta.url);
const OUTPUT = new URL("../../calibration/", import.meta.url);
const BLOCK = 8;

/** RGBA pixels, upright and in sRGB. */
async function readPixels(bytes) {
  const { data, info } = await sharp(bytes)
    .autoOrient()
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
}

/** Luminance over a white background, so that transparent pixels compare as seen. */
function toLuminance({ data }) {
  const luminance = new Float32Array(data.length / 4);
  for (let i = 0; i < luminance.length; i += 1) {
    const [red, green, blue, alpha] = data.subarray(i * 4, i * 4 + 4);
    const color = 0.299 * red + 0.587 * green + 0.114 * blue;
    luminance[i] = 255 + (color - 255) * (alpha / 255);
  }
  return luminance;
}

/** Mean SSIM on 8 x 8 blocks, and the score of the worst 1 % of the blocks. 1 means identical. */
function ssim(a, b, { width, height }) {
  const scores = [];
  for (let top = 0; top + BLOCK <= height; top += BLOCK) {
    for (let left = 0; left + BLOCK <= width; left += BLOCK) {
      let [sumA, sumB, squaresA, squaresB, products] = [0, 0, 0, 0, 0];
      for (let y = top; y < top + BLOCK; y += 1) {
        for (let x = left; x < left + BLOCK; x += 1) {
          const [p, q] = [a[y * width + x], b[y * width + x]];
          sumA += p;
          sumB += q;
          squaresA += p * p;
          squaresB += q * q;
          products += p * q;
        }
      }
      const count = BLOCK * BLOCK;
      const [meanA, meanB] = [sumA / count, sumB / count];
      const varianceA = squaresA / count - meanA ** 2;
      const varianceB = squaresB / count - meanB ** 2;
      const covariance = products / count - meanA * meanB;
      const [c1, c2] = [6.5025, 58.5225];
      scores.push(
        ((2 * meanA * meanB + c1) * (2 * covariance + c2)) /
          ((meanA ** 2 + meanB ** 2 + c1) * (varianceA + varianceB + c2)),
      );
    }
  }
  scores.sort((x, y) => x - y);
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return { mean, worst: scores[Math.floor(scores.length / 100)] };
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT, { recursive: true });

const { files } = JSON.parse(readFileSync(new URL("index.json", CORPUS), "utf8"));
const rows = [];
for (const { file, kind } of files) {
  if (!NODE_IMAGE_KINDS.includes(kind)) continue;
  const bytes = new Uint8Array(readFileSync(new URL(file, CORPUS)));
  let original = null;
  for (const mode of MODES) {
    const start = performance.now();
    const result = await compressImage(bytes, mode);
    const milliseconds = Math.round(performance.now() - start);
    // Broken files of the corpus are refused.
    if (!result.ok) break;
    const { kept, after, before, bytes: output } = result.value;
    original ??= await readPixels(bytes);
    const target = { width: after.width, height: after.height };
    const isSameSize = after.width === original.width && after.height === original.height;
    const reference = isSameSize ? original.data : resample(original.data, original, target);
    const score = ssim(
      toLuminance({ data: reference }),
      toLuminance(await readPixels(output)),
      target,
    );
    const name = `${file}.${mode}.${kept === "original" ? kind : "webp"}`;
    writeFileSync(new URL(name, OUTPUT), output);
    copyFileSync(new URL(file, CORPUS), new URL(file, OUTPUT));
    rows.push({
      file,
      mode,
      kept,
      name,
      milliseconds,
      before: before.size,
      after: after.size,
      ...target,
      ...score,
    });
  }
}

writeFileSync(new URL("results.json", OUTPUT), `${JSON.stringify(rows, null, 2)}\n`);
const page = readFileSync(new URL("./measure-page.html", import.meta.url), "utf8");
writeFileSync(
  new URL("index.html", OUTPUT),
  page.replace("/* ROWS */ []", () => JSON.stringify(rows)),
);

const gain = ({ before, after }) => `-${String(Math.round((1 - after / before) * 100))} %`;
console.log("| File | Mode | Before (KB) | After (KB) | Gain | SSIM | Worst 1 % | ms |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const row of rows) {
  const { file, mode, kept, before, after, mean, worst, milliseconds } = row;
  const cells = [
    file,
    mode,
    Math.round(before / 1000),
    Math.round(after / 1000),
    kept === "original" ? "kept" : gain(row),
    mean.toFixed(4),
    worst.toFixed(3),
    milliseconds,
  ];
  console.log(`| ${cells.join(" | ")} |`);
}
console.log(`\nComparison page: ${fileURLToPath(new URL("index.html", OUTPUT))}`);
