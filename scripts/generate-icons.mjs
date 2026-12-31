// Regenerates favicon.ico + apple-touch-icon.png from public/monogram.svg.
// Run: node scripts/generate-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const svg = await readFile(new URL("../public/monogram.svg", import.meta.url));
const png = (size) =>
  sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();

await writeFile(
  new URL("../public/apple-touch-icon.png", import.meta.url),
  await png(180),
);
await writeFile(
  new URL("../public/favicon.ico", import.meta.url),
  await pngToIco([await png(16), await png(32), await png(48)]),
);
console.log("icons written");
