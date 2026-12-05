import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { getIranLocationIndex } from "../lib/iran-location-data.js";
import { normalizeIranPlaceName } from "../lib/iran-location-index.js";
import { j as e } from "../lib/jsx.js";

function nativeField(id) {
  return id ? document.getElementById(id) : null;
}

function emitValue(field, value) {
  if (!field) return;
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

function nativeOptions(field) {
  if (field?.tagName !== "SELECT") return [];
  return Array.from(field.options)
    .filter((option) => option.value !== "")
    .map((option) => ({ value: option.value, label: option.textContent.trim() }))
    .filter((option) => option.label);
}

function setCityOptions(field, cities, selectedCity = "", preserveUnknown = false) {
  if (field?.tagName === "SELECT") {
    const options = [{ value: "", label: "انتخاب شهر" }, ...cities.map((city) => ({ value: city, label: city }))];
    if (preserveUnknown && selectedCity && !cities.includes(selectedCity)) {
      options.push({ value: selectedCity, label: selectedCity });
    }
    field.replaceChildren(...options.map(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      return option;
    }));
  }
  if (field) field.value = selectedCity;
}

function LocationCombobox({ label, value, options, placeholder, disabled, onSelect, searchLabel }) {
  const id = useId();
  const root = useRef(null);
  const search = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(() => {
    const needle = normalizeIranPlaceName(query);
    return needle
      ? options.filter((option) => normalizeIranPlaceName(option.label).includes(needle))
      : options;
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    search.current?.focus();
    const closeOutside = (event) => {
      if (root.current && !root.current.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  return e.jsxs("div", {
    className: "jluxe-location-picker__control",
    ref: root,
    children: [
      e.jsx("label", { className: "jluxe-location-picker__label", htmlFor: `${id}-trigger`, children: label }),
      e.jsxs("button", {
        id: `${id}-trigger`,
        className: "jluxe-location-picker__trigger",
        type: "button",
        disabled,
        role: "combobox",
        "aria-expanded": open,
        "aria-controls": `${id}-listbox`,
        "aria-haspopup": "listbox",
        onClick: () => setOpen((previous) => !previous),
        children: [
          e.jsx("span", { className: selected ? "jluxe-location-picker__value" : "jluxe-location-picker__placeholder", children: selected?.label ?? placeholder }),
          e.jsx("svg", { viewBox: "0 0 24 24", "aria-hidden": true, children: e.jsx("path", { d: "m7 10 5 5 5-5" }) }),
        ],
      }),
      open && e.jsxs("div", {
        className: "jluxe-location-picker__menu",
        children: [
          e.jsx("input", {
            ref: search,
            className: "jluxe-location-picker__search",
            type: "search",
            value: query,
            placeholder: searchLabel,
            "aria-label": searchLabel,
            "aria-controls": `${id}-listbox`,
            onChange: (event) => setQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === "Enter" && filtered[0]) {
                event.preventDefault();
                onSelect(filtered[0].value);
                setOpen(false);
                setQuery("");
              }
            },
          }),
          e.jsx("ul", {
            id: `${id}-listbox`,
            className: "jluxe-location-picker__options",
            role: "listbox",
            "aria-label": label,
            children: filtered.length
              ? filtered.map((option) => e.jsx("li", {
                  role: "option",
                  "aria-selected": option.value === value,
                  children: e.jsx("button", {
                    type: "button",
                    className: "jluxe-location-picker__option",
                    onClick: () => {
                      onSelect(option.value);
                      setOpen(false);
                      setQuery("");
                    },
                    children: option.label,
                  }),
                }, option.value))
              : e.jsx("li", { className: "jluxe-location-picker__empty", children: "موردی پیدا نشد" }),
          }),
        ],
      }),
    ],
  });
}

export default function AddressPicker({ root }) {
  const index = getIranLocationIndex(window);
  const [active, setActive] = useState(false);
  const [stateValue, setStateValue] = useState("");
  const [cityValue, setCityValue] = useState("");
  const stateId = root?.dataset.stateId || "";
  const cityId = root?.dataset.cityId || "";
  const countryId = root?.dataset.countryId || "";

  useEffect(() => {
    const stateField = nativeField(stateId);
    const cityField = nativeField(cityId);
    const countryField = nativeField(countryId);
    if (!stateField || !cityField) return undefined;

    const stateRow = stateField.closest(".form-row");
    const cityRow = cityField.closest(".form-row");
    const hiddenRows = [stateRow].filter(Boolean);
    const supported = () => !countryField || String(countryField.value || "IR").toUpperCase() === "IR";
    const options = nativeOptions(stateField);
    const resolveState = (value) => {
      const selected = options.find((option) => option.value === value);
      return index.codeForState(value, selected?.label || "");
    };

    function refreshFromNative() {
      const code = resolveState(stateField.value);
      const cities = index.citiesForState(code);
      const currentCity = String(cityField.value || "");
      if (cityField.tagName === "SELECT") {
        const validCity = cities.includes(currentCity) ? currentCity : "";
        // Preserve a legacy or rural value on initial/server-selected render only.
        setCityOptions(cityField, cities, validCity || currentCity, !code || cities.length === 0 || !validCity);
      }
      setStateValue(String(stateField.value || ""));
      setCityValue(String(cityField.value || ""));
    }

    function updateVisibility() {
      const isIran = supported();
      setActive(isIran && options.length > 0);
      hiddenRows.forEach((row) => row.classList.toggle("jluxe-location-native-row--enhanced", isIran));
      cityRow?.classList.toggle("jluxe-location-picker-row--enhanced", isIran);
      if (isIran) refreshFromNative();
    }

    function onExternalCityChange() {
      setCityValue(String(cityField.value || ""));
    }

    function onExternalStateChange() {
      const code = resolveState(stateField.value);
      const cities = index.citiesForState(code);
      const currentCity = String(cityField.value || "");
      const nextCity = cities.includes(currentCity) ? currentCity : "";
      if (cityField.tagName === "SELECT") setCityOptions(cityField, cities, nextCity, false);
      else if (currentCity !== nextCity) cityField.value = nextCity;
      setStateValue(String(stateField.value || ""));
      setCityValue(nextCity);
    }

    stateField.addEventListener("change", onExternalStateChange);
    cityField.addEventListener("change", onExternalCityChange);
    countryField?.addEventListener("change", updateVisibility);
    updateVisibility();

    return () => {
      stateField.removeEventListener("change", onExternalStateChange);
      cityField.removeEventListener("change", onExternalCityChange);
      countryField?.removeEventListener("change", updateVisibility);
      hiddenRows.forEach((row) => row.classList.remove("jluxe-location-native-row--enhanced"));
      cityRow?.classList.remove("jluxe-location-picker-row--enhanced");
    };
  }, [cityId, countryId, index, stateId]);

  const stateField = nativeField(stateId);
  const nativeStates = nativeOptions(stateField);
  const stateOptions = nativeStates.length
    ? nativeStates.map((option) => ({
        ...option,
        value: index.codeForState(option.value, option.label) ? option.value : option.value,
      }))
    : index.states;
  const code = index.codeForState(stateValue, stateOptions.find((option) => option.value === stateValue)?.label || "");
  const cityOptions = index.citiesForState(code).map((city) => ({ value: city, label: city }));
  if (cityValue && !cityOptions.some((option) => option.value === cityValue)) {
    cityOptions.unshift({ value: cityValue, label: cityValue });
  }

  if (!active) return null;
  return e.jsxs("section", {
    className: "jluxe-location-picker",
    dir: "rtl",
    "aria-label": "انتخاب استان و شهر",
    children: [
      e.jsx(LocationCombobox, {
        label: "استان",
        value: stateValue,
        options: stateOptions,
        placeholder: "انتخاب استان",
        searchLabel: "جست‌وجوی استان",
        onSelect: (value) => {
          const stateElement = nativeField(stateId);
          const cityElement = nativeField(cityId);
          const selectedState = stateOptions.find((option) => option.value === value);
          if (!stateElement || !cityElement) return;
          stateElement.value = value;
          const nextCode = index.codeForState(value, selectedState?.label || "");
          const available = index.citiesForState(nextCode);
          const oldCity = String(cityElement.value || "");
          const nextCity = available.includes(oldCity) ? oldCity : "";
          if (cityElement.tagName === "SELECT") setCityOptions(cityElement, available, nextCity, false);
          else cityElement.value = nextCity;
          // Keep the WooCommerce selects/inputs authoritative for validation,
          // update_order_review and the final checkout POST.
          stateElement.dispatchEvent(new Event("input", { bubbles: true }));
          stateElement.dispatchEvent(new Event("change", { bubbles: true }));
          if (String(cityElement.value || "") !== nextCity) cityElement.value = nextCity;
          setStateValue(value);
          setCityValue(nextCity);
        },
      }),
      e.jsx(LocationCombobox, {
        label: "شهر",
        value: cityValue,
        options: cityOptions,
        placeholder: code ? "انتخاب شهر" : "ابتدا استان را انتخاب کنید",
        searchLabel: "جست‌وجوی شهر",
        disabled: !code,
        onSelect: (value) => {
          const cityElement = nativeField(cityId);
          if (!cityElement) return;
          if (cityElement.tagName === "SELECT" && !Array.from(cityElement.options).some((option) => option.value === value)) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            cityElement.appendChild(option);
          }
          emitValue(cityElement, value);
          setCityValue(value);
        },
      }),
    ],
  });
}
