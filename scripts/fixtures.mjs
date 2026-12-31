// Builds and checks the test corpus in packages/core/test/fixtures.
// Usage:
//   node scripts/fixtures.mjs import <source> <name>   copy a file without its personal metadata
//   node scripts/fixtures.mjs make                     rebuild the generated files
//   node scripts/fixtures.mjs check                    fail if personal metadata is left
// Needs exiftool (import, make, check) and ffmpeg (make), in the PATH or in EXIFTOOL and FFMPEG.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

const DIR = fileURLToPath(new URL("../packages/core/test/fixtures/", import.meta.url));
const EXIFTOOL = process.env.EXIFTOOL ?? "exiftool";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

// Holds invented metadata on purpose, so that removing it can be tested.
const WITH_METADATA = "metadata.jpg";

const out = (name) => join(DIR, name);
const exiftool = (...args) => execFileSync(EXIFTOOL, args, { encoding: "utf8" });
const ffmpeg = (...args) =>
  execFileSync(FFMPEG, ["-v", "error", "-y", "-fflags", "+bitexact", ...args], {
    stdio: ["ignore", "inherit", "inherit"],
  });
const lavfi = (...sources) => sources.flatMap((source) => ["-f", "lavfi", "-i", source]);
const BITEXACT = ["-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact"];

// Removes everything except the EXIF orientation and the color profile.
function importFile(source, name) {
  copyFileSync(source, out(name));
  exiftool(
    "-q",
    "-overwrite_original",
    "-all=",
    "--ICC_Profile:all",
    "-tagsFromFile",
    "@",
    "-IFD0:Orientation",
    out(name),
  );
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
}

// A valid PNG header that declares 60000 x 60000 pixels, with almost no data behind it.
function pngBomb() {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(60_000, 0);
  header.writeUInt32BE(60_000, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(Buffer.alloc(1024))),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeImages(tmp) {
  const still = ["-frames:v", "1", ...BITEXACT];
  const alpha =
    "color=c=0x5b9df5:s=800x600,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='255*Y/H':a='255*between(hypot(X-W/2,Y-H/2),0,250)*X/W'";
  ffmpeg(...lavfi(alpha), ...still, out("transparent.png"));
  ffmpeg(...lavfi("testsrc2=s=640x480"), ...still, out("pattern.bmp"));
  ffmpeg(...lavfi("testsrc2=s=640x480"), ...still, out("pattern.tiff"));
  ffmpeg(
    ...lavfi("testsrc2=s=640x480"),
    ...still,
    "-c:v",
    "libaom-av1",
    "-crf",
    "30",
    out("pattern.avif"),
  );
  ffmpeg(...lavfi("testsrc2=s=320x240"), ...still, out("still.gif"));
  ffmpeg(
    ...lavfi("testsrc2=s=320x240:r=10:d=1.2,split[a][b];[a]palettegen[p];[b][p]paletteuse"),
    ...BITEXACT,
    out("animated.gif"),
  );
  // 54 megapixels
  ffmpeg(
    ...lavfi("gradients=s=9000x6000:c0=0x203050:c1=0xe0a060:x0=0:y0=0:x1=9000:y1=6000"),
    ...still,
    "-q:v",
    "6",
    out("huge.jpg"),
  );
  ffmpeg(
    "-i",
    out("photo-iphone-hills.jpg"),
    "-vf",
    "scale=1600:-2",
    ...still,
    "-c:v",
    "libwebp",
    "-quality",
    "15",
    out("already-small.webp"),
  );

  const metadata = out(WITH_METADATA);
  ffmpeg(...lavfi("testsrc2=s=800x600"), ...still, "-q:v", "3", metadata);
  exiftool(
    "-q",
    "-overwrite_original",
    "-Orientation#=6",
    "-Make=Fixture",
    "-Model=Fixture Phone",
    "-SerialNumber=TEST-0000",
    "-OwnerName=Fixture Owner",
    "-DateTimeOriginal=2020:01:01 12:00:00",
    // Point Nemo, in the middle of the Pacific Ocean
    "-GPSLatitude=48.8767",
    "-GPSLatitudeRef=S",
    "-GPSLongitude=123.3933",
    "-GPSLongitudeRef=W",
    metadata,
  );

  writeFileSync(
    out("vector.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" /></svg>\n',
  );

  // Broken files
  const source = join(tmp, "source.jpg");
  ffmpeg(...lavfi("testsrc2=s=1280x960"), ...still, "-q:v", "3", source);
  const bytes = readFileSync(source);
  writeFileSync(out("truncated.jpg"), bytes.subarray(0, Math.floor(bytes.length / 3)));
  copyFileSync(out("transparent.png"), out("png-named-as.jpg"));
  writeFileSync(out("bomb.png"), pngBomb());
  writeFileSync(out("empty.jpg"), "");
}

function makeVideos() {
  const h264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20"];
  const aac = ["-c:a", "aac", "-b:a", "128k", "-flags:a", "+bitexact"];
  const tone = "sine=f=440:r=48000";
  const landscape = [...lavfi("testsrc2=s=1280x720:r=30:d=3", `${tone}:d=3`), ...BITEXACT];
  ffmpeg(...landscape, ...h264, ...aac, "-movflags", "+faststart", out("landscape.mp4"));
  ffmpeg(...landscape, ...h264, ...aac, out("landscape.mkv"));
  ffmpeg(...landscape, "-c:v", "mpeg4", "-q:v", "5", "-c:a", "libmp3lame", out("landscape.avi"));
  ffmpeg(
    ...landscape,
    ...["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-cpu-used", "5"],
    ...["-c:a", "libopus", "-b:a", "96k", "-flags:a", "+bitexact"],
    out("landscape.webm"),
  );
  ffmpeg(
    ...landscape,
    ...["-c:v", "libx265", "-pix_fmt", "yuv420p", "-crf", "26", "-tag:v", "hvc1"],
    ...["-x265-params", "log-level=error"],
    ...aac,
    out("hevc.mov"),
  );
  ffmpeg(
    ...lavfi("testsrc2=s=640x360:r=30:d=2"),
    ...BITEXACT,
    ...h264,
    "-movflags",
    "+faststart",
    out("silent.mp4"),
  );
}

// Stored in landscape with a rotation flag, like the videos of a phone held upright.
function makeRotatedVideo(tmp) {
  const flat = join(tmp, "flat.mp4");
  ffmpeg(
    ...lavfi("testsrc2=s=3840x2160:r=30:d=1", "sine=f=440:r=48000:d=1"),
    ...BITEXACT,
    ...["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "28", "-c:a", "aac"],
    flat,
  );
  ffmpeg(
    ...["-display_rotation:v:0", "-90", "-i", flat],
    ...["-c", "copy", ...BITEXACT, "-movflags", "+faststart"],
    out("vertical-4k.mp4"),
  );
  const bytes = readFileSync(out("landscape.mp4"));
  writeFileSync(out("truncated.mp4"), bytes.subarray(0, Math.floor(bytes.length / 2)));
}

function make() {
  const tmp = mkdtempSync(join(tmpdir(), "ashpaw-fixtures-"));
  try {
    makeImages(tmp);
    makeVideos();
    makeRotatedVideo(tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function check() {
  const { files } = JSON.parse(readFileSync(out("index.json"), "utf8"));
  const personal =
    /^(GPS.*|.*Serial.*|.*Owner.*|Artist|Creator|By-line|Make|Model|HostComputer|DateTimeOriginal|.*Location.*)$/;
  let failed = false;
  for (const { file } of files) {
    if (file === WITH_METADATA || file === "empty.jpg") continue;
    const [tags] = JSON.parse(exiftool("-j", "-a", "-u", "-m", out(file)));
    const found = Object.keys(tags).filter((tag) => personal.test(tag));
    if (found.length > 0) {
      failed = true;
      console.error(`${file}: ${found.join(", ")}`);
    }
  }
  if (failed) process.exit(1);
  console.log(`${files.length} files, no personal metadata.`);
}

const [command, source, name] = process.argv.slice(2);
if (command === "import" && source && name) importFile(source, name);
else if (command === "make") make();
else if (command === "check") check();
else {
  console.error("Usage: node scripts/fixtures.mjs import <source> <name> | make | check");
  process.exit(1);
}
