import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const build = resolve(process.argv[2] ?? "dist");
const index = JSON.parse(await readFile(resolve(build, "_data/index.json"), "utf8"));
const invalidMarkers = [];
for (const { id, entries } of index) {
  const manifest = JSON.parse(await readFile(resolve(build, "_data", id, "manifest.json"), "utf8"));
  const indexed = new Map(entries.map(entry => [entry.day, entry]));
  const manifested = new Map(manifest.entries.map(entry => [entry.day, entry]));
  for (const day of new Set([...indexed.keys(), ...manifested.keys()])) {
    const indexEntry = indexed.get(day);
    const manifestEntry = manifested.get(day);
    const flag = indexEntry?.draft;
    if (!indexEntry || !manifestEntry || (flag !== undefined && flag !== true) ||
        manifestEntry.draft !== flag) {
      invalidMarkers.push(`${id}/${day}`);
    }
  }
}
const external = JSON.parse(await readFile(resolve(build, "_data/external.json"), "utf8"));
const hidden = external.filter(calendar => calendar.live !== true).map(calendar => calendar.id);
if (hidden.length) {
  console.error(`Production deployment refused. External calendars that are not live in the build: ${hidden.join(", ")}`);
  process.exitCode = 1;
}
if (invalidMarkers.length) {
  console.error(`Production deployment refused. Inconsistent days or draft markers: ${invalidMarkers.join(", ")}`);
  process.exitCode = 1;
}
