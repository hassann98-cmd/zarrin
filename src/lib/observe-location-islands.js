import { mountIsland } from "./islands.js";

const selector = '[data-jluxe-island="iran-location-picker"]';

/** Keep one native field pair and one picker per logical WooCommerce location. */
export function deduplicateLocationMarkup(doc = document) {
  const roots = Array.from(doc.querySelectorAll(selector));
  const fieldIds = new Set();
  const seenPairs = new Set();

  roots.forEach((root) => {
    const stateId = root.dataset.stateId || "";
    const cityId = root.dataset.cityId || "";
    if (stateId) fieldIds.add(stateId);
    if (cityId) fieldIds.add(cityId);
    if (!stateId || !cityId) return;
    const pair = `${stateId}::${cityId}`;
    if (seenPairs.has(pair)) root.remove();
    else seenPairs.add(pair);
  });

  const fieldsById = new Map();
  doc.querySelectorAll("select[id], input[id], textarea[id]").forEach((field) => {
    if (!fieldIds.has(field.id) || !field.closest("form.checkout, form.woocommerce-cart, .woocommerce-shipping-calculator")) return;
    const fields = fieldsById.get(field.id) || [];
    fields.push(field);
    fieldsById.set(field.id, fields);
  });
  fieldsById.forEach((fields) => {
    fields.slice(1).forEach((field) => {
      const row = field.closest(".form-row");
      if (row) row.remove();
      else field.remove();
    });
  });
}

export function mountLocationIslands(load) {
  const mountedRoots = new Map();
  deduplicateLocationMarkup(document);
  const mountRoot = (element) => {
    if (!element.isConnected || mountedRoots.has(element)) return;
    mountedRoots.set(element, null);
    mountIsland(element, load).then((unmount) => {
      if (element.isConnected) mountedRoots.set(element, unmount);
      else { mountedRoots.delete(element); unmount(); }
    });
  };
  document.querySelectorAll(selector).forEach(mountRoot);
  const observer = new MutationObserver((records) => {
    deduplicateLocationMarkup(document);
    for (const record of records) {
      for (const removed of record.removedNodes) {
        const detached = [];
        if (removed.matches?.(selector)) detached.push(removed);
        detached.push(...(removed.querySelectorAll?.(selector) || []));
        for (const element of detached) {
          const unmount = mountedRoots.get(element);
          if (unmount) { unmount(); mountedRoots.delete(element); }
        }
      }
      for (const added of record.addedNodes) {
        if (added.matches?.(selector)) mountRoot(added);
        added.querySelectorAll?.(selector).forEach(mountRoot);
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return observer;
}
