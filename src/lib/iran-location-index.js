export const IRAN_STATE_LABELS = Object.freeze({
  THR: "تهران",
  ABZ: "البرز",
  EAZ: "آذربایجان شرقی",
  WAZ: "آذربایجان غربی",
  ADL: "اردبیل",
  ESF: "اصفهان",
  ILM: "ایلام",
  BHR: "بوشهر",
  CHB: "چهارمحال و بختیاری",
  KHZ: "خوزستان",
  FRS: "فارس",
  GZN: "قزوین",
  GIL: "گیلان",
  GLS: "گلستان",
  LRS: "لرستان",
  MKZ: "مرکزی",
  MZN: "مازندران",
  HRZ: "هرمزگان",
  HDN: "همدان",
  YZD: "یزد",
  KRH: "کرمانشاه",
  KRN: "کرمان",
  KRD: "کردستان",
  KBD: "کهگیلویه و بویراحمد",
  SKH: "خراسان جنوبی",
  RKH: "خراسان رضوی",
  NKH: "خراسان شمالی",
  SMN: "سمنان",
  SBN: "سیستان و بلوچستان",
  ZJN: "زنجان",
  QHM: "قم",
});

const CACHE_PREFIX = "jluxe:iran-locations:v1:";
const NORMALIZE_RE = /[\s\u200c\u200d\u2060\ufeff\-‐‑‒–—−]+/g;

export function normalizeIranPlaceName(value) {
  return String(value ?? "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[آأإٱ]/g, "ا")
    .replace(/[ةۀ]/g, "ه")
    .replace(/ـ/g, "")
    .replace(NORMALIZE_RE, "")
    .trim()
    .toLocaleLowerCase("fa-IR");
}

function isSafeCityList(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 1200 &&
    value.every((city) => typeof city === "string" && city.trim().length > 0 && city.length <= 120)
  );
}

function validCachedIndex(value, version) {
  if (!value || value.version !== version || !value.citiesByState || typeof value.citiesByState !== "object") return false;
  return Object.keys(IRAN_STATE_LABELS).every((code) => isSafeCityList(value.citiesByState[code]));
}

function dedupeCities(primary, secondary) {
  const seen = new Set();
  const output = [];
  for (const item of [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])]) {
    if (typeof item !== "string") continue;
    const city = item.trim();
    const key = normalizeIranPlaceName(city);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(city);
  }
  return output;
}

function citiesFromSource(source, code, label) {
  if (!source || typeof source !== "object") return [];
  const value = source[code] ?? source[label];
  return Array.isArray(value) ? value : [];
}

function buildIndex(source, bundledCities, version) {
  const citiesByState = Object.create(null);
  const stateLabelByCode = Object.create(null);
  const codeByStateLabel = Object.create(null);
  const states = Object.entries(IRAN_STATE_LABELS).map(([code, label]) => {
    stateLabelByCode[code] = label;
    codeByStateLabel[normalizeIranPlaceName(label)] = code;
    citiesByState[code] = dedupeCities(
      citiesFromSource(source, code, label),
      bundledCities?.[label],
    );
    return { value: code, label };
  });

  return Object.freeze({
    version,
    states: Object.freeze(states),
    stateLabelByCode: Object.freeze(stateLabelByCode),
    codeByStateLabel: Object.freeze(codeByStateLabel),
    citiesByState: Object.freeze(citiesByState),
    citiesForState(codeOrName) {
      const raw = String(codeOrName ?? "").trim();
      const code = IRAN_STATE_LABELS[raw.toUpperCase()]
        ? raw.toUpperCase()
        : codeByStateLabel[normalizeIranPlaceName(raw)];
      return code ? citiesByState[code] ?? [] : [];
    },
    codeForState(codeOrName, optionLabel = "") {
      const raw = String(codeOrName ?? "").trim();
      if (IRAN_STATE_LABELS[raw.toUpperCase()]) return raw.toUpperCase();
      return codeByStateLabel[normalizeIranPlaceName(optionLabel || raw)] ?? "";
    },
  });
}

/** Build a fully available in-memory index; localStorage is only a warm cache, never a network dependency. */
export function createIranLocationIndex({ source = {}, bundledCities = {}, version = "local-v1", storage = null } = {}) {
  const cacheKey = CACHE_PREFIX + String(version);
  if (storage) {
    try {
      const cached = JSON.parse(storage.getItem(cacheKey) || "null");
      if (validCachedIndex(cached, String(version))) {
        return buildIndex(cached.citiesByState, bundledCities, String(version));
      }
    } catch {
      // Storage may be disabled, full, or contain stale/corrupt JSON; use the trusted source.
    }
  }
  return buildIndex(source, bundledCities, String(version));
}

export function scheduleIranLocationCacheWarmup(win, index, storage = win?.localStorage) {
  if (!win || !storage || !index) return false;
  const write = () => {
    try {
      const citiesByState = Object.fromEntries(
        Object.entries(index.citiesByState).map(([code, cities]) => [code, [...cities]]),
      );
      storage.setItem(
        CACHE_PREFIX + String(index.version),
        JSON.stringify({ version: index.version, citiesByState }),
      );
    } catch {
      // Quota/privacy-mode failures are non-fatal; the page already holds all cities in memory.
    }
  };
  try {
    if (typeof win.requestIdleCallback === "function") {
      win.requestIdleCallback(write, { timeout: 1200 });
    } else {
      win.setTimeout(write, 0);
    }
    return true;
  } catch {
    return false;
  }
}
