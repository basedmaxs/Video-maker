// Draws sprites for the renderer. One JSON job per stdin line -> "w h bytes\n" + raw RGBA on stdout.
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { createInterface } from "node:readline";
import { unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "./load.mjs";

GlobalFonts.registerFromPath(join(dirname(fileURLToPath(import.meta.url)), "..", "blender", "fonts", "ArchivoBlack-Regular.ttf"), "Archivo Black");
const T = await load();
try { unlinkSync(join(dirname(fileURLToPath(import.meta.url)), "..", "out", `_toon_${process.pid}.mjs`)); } catch {}

// character sheet: 1000 x 1150 design units, the 600 x 1000 design space sits at (200, 150)
const SHEET = { w: 1000, h: 1150, x: 200, y: 150 };

const draw = (job) => {
  if (job.kind === "shadow") {
    const c = createCanvas(128, 128);
    T.fxContact(new T.Pen(c.getContext("2d")), job.color ?? "#5a4a66");
    return c;
  }
  if (job.kind === "item") {
    const s = job.s ?? 1, c = createCanvas(Math.round(T.ITEM.w * s), Math.round(T.ITEM.h * s)), g = c.getContext("2d");
    g.scale(s, s);
    T.drawItem(new T.Pen(g), job.name, job.t ?? 0);
    return c;
  }
  if (job.kind === "fx") {
    const [w, h] = T.fxSize(job.name), s = job.s ?? 1;
    const c = createCanvas(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))), g = c.getContext("2d");
    g.scale(s, s);
    T.drawFx(new T.Pen(g), job.name, job.k ?? 0, job.t ?? 0);
    return c;
  }
  const s = job.s ?? 1, c = createCanvas(Math.round(SHEET.w * s), Math.round(SHEET.h * s)), g = c.getContext("2d");
  g.scale(s, s);
  g.translate(SHEET.x, SHEET.y);
  T.setCustom(job.custom);
  T.drawFigure(new T.Pen(g), job.look, job.state ?? {}, job.seed ?? 1);
  return c;
};

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  try {
    const c = draw(JSON.parse(line)), data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    process.stdout.write(`${c.width} ${c.height} ${buf.length}\n`);
    process.stdout.write(buf);
  } catch (e) {
    process.stdout.write(`ERR ${String(e.message).replace(/\n/g, " ")}\n`);
  }
}
