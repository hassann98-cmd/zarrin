import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createIranLocationIndex,
  IRAN_STATE_LABELS,
  normalizeIranPlaceName,
  scheduleIranLocationCacheWarmup,
} from "../src/lib/iran-location-index.js";

const sourceCities = JSON.parse(readFileSync(new URL("../inc/data/iran-cities.json", import.meta.url), "utf8"));
const index = createIranLocationIndex({ bundledCities: sourceCities, version: "test-7" });

test("Iran locations map every province to an O(1) city list without any network loader", () => {
  assert.equal(index.states.length, 31);
  assert.deepEqual(Object.keys(index.citiesByState).sort(), Object.keys(IRAN_STATE_LABELS).sort());
  for (const [code, label] of Object.entries(IRAN_STATE_LABELS)) {
    assert.ok(index.citiesByState[code].length > 0, `${label} has cities`);
    assert.equal(index.citiesForState(code), index.citiesByState[code]);
    assert.equal(index.citiesForState(label), index.citiesByState[code]);
  }
  assert.ok(index.citiesForState("تهران").includes("تهران"));
  assert.ok(index.citiesForState("خراسان رضوی").length > 50, "large lists are complete, not delayed partial pages");
});

test("WooCommerce's official state codes are the keys while legacy and source data are merged and deduplicated", () => {
  const partial = { THR: ["تهران", "شهر جدید"] };
  const merged = createIranLocationIndex({ source: partial, bundledCities: sourceCities, version: "mix" });
  assert.ok(merged.citiesForState("THR").includes("تهران"));
  assert.ok(merged.citiesForState("THR").includes("شهر جدید"));
  assert.equal(merged.citiesForState("THR").filter((city) => normalizeIranPlaceName(city) === "تهران").length, 1);
  assert.equal(merged.codeForState("THR"), "THR");
  assert.equal(merged.codeForState("تهران"), "THR");
  assert.equal(normalizeIranPlaceName("خراسان‌رضوی"), normalizeIranPlaceName("خراسان رضوی"));
  assert.equal(normalizeIranPlaceName("آذربایجان شرقی"), normalizeIranPlaceName("اذربايجان‌شرقى"));
  assert.equal(normalizeIranPlaceName("کهگیلویه"), normalizeIranPlaceName("کهگیلویة"));
});

test("versioned localStorage is validated, corrupt entries fall back to trusted source data", () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  const win = {
    requestIdleCallback(callback) { this.idle = callback; },
  };
  assert.equal(scheduleIranLocationCacheWarmup(win, index, storage), true);
  assert.equal(memory.size, 0, "cache writes are deferred so page paint is not blocked");
  win.idle();
  assert.equal(memory.size, 1);
  const cached = createIranLocationIndex({ version: "test-7", storage });
  assert.deepEqual(cached.citiesByState, index.citiesByState);
  assert.equal(createIranLocationIndex({ version: "different-version", bundledCities: sourceCities, storage }).citiesForState("THR").length, index.citiesForState("THR").length);

  memory.set("jluxe:iran-locations:v1:bad", "{malformed");
  const recovered = createIranLocationIndex({ source: { THR: ["سرور" ] }, bundledCities: sourceCities, version: "bad", storage });
  assert.ok(recovered.citiesForState("THR").includes("سرور"));
  assert.ok(recovered.citiesForState("THR").includes("تهران"), "bundled data remains the safe fallback");
});

test("storage exceptions never prevent the fully in-memory data index", () => {
  const storage = {
    getItem() { throw new Error("privacy mode"); },
    setItem() { throw new Error("quota"); },
  };
  const result = createIranLocationIndex({ bundledCities: sourceCities, storage, version: "privacy" });
  assert.ok(result.citiesForState("QHM").includes("قم"));
  const win = { setTimeout(callback) { callback(); } };
  assert.equal(scheduleIranLocationCacheWarmup(win, result, storage), true);
});
