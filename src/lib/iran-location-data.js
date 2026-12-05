import bundledCities from "../../inc/data/iran-cities.json";
import {
  createIranLocationIndex,
  scheduleIranLocationCacheWarmup,
} from "./iran-location-index.js";

const indexes = new WeakMap();

function safeStorage(win) {
  try {
    return win?.localStorage ?? null;
  } catch {
    return null;
  }
}

export function getIranLocationIndex(win = window) {
  if (win && indexes.has(win)) return indexes.get(win);
  const settings = win?.JLuxeThemeSettings ?? {};
  const source = settings.iranCities && typeof settings.iranCities === "object"
    ? settings.iranCities
    : {};
  const version = String(settings.iranCitiesVersion || "bundled-iran-cities-v1");
  const index = createIranLocationIndex({
    source,
    bundledCities,
    version,
    storage: safeStorage(win),
  });
  if (win) {
    indexes.set(win, index);
    scheduleIranLocationCacheWarmup(win, index, safeStorage(win));
  }
  return index;
}
