// One module out of the framework files, untouched on disk: toon.ts (types stripped) + roman.js, then this kit's
// motion.js, wardrobe.js, xray.js, fx.js and cast.js. They use toon.ts helpers that it does not export, so they are joined into one scope.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const load = async () => {
  const read = (f) => readFileSync(join(here, f), "utf8");
  const src = [stripTypeScriptTypes(read("toon.ts")), read("roman.js"), read("motion.js"), read("wardrobe.js"), read("xray.js"), read("fx.js"), read("cast.js")].join("\n").replace(/^export /gm, "")
    + "\nexport { Pen, bodyFront, bodySide, romanFront, drawFigure, setCustom, drawItem, ITEM, itemNames, drawFx, fxSize, fxContact, RIFLEMAN, OFFICER, KID, PARENT, soldier, townsfolk, OUTFITS };\n";
  const out = join(here, "..", "out");
  mkdirSync(out, { recursive: true });
  const file = join(out, `_toon_${process.pid}.mjs`);
  writeFileSync(file, src);
  return import(pathToFileURL(file).href);
};
