// MapLibre starts a background worker from a separate file, which Next.js does not bundle.
// This copies it to public/ before every dev start and build, so it always matches the installed version.
import { copyFile, mkdir } from "node:fs/promises";

const from = new URL("../node_modules/maplibre-gl/dist/", import.meta.url);
const to = new URL("../public/maplibre/", import.meta.url);

await mkdir(to, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  await copyFile(new URL(file, from), new URL(file, to));
}
