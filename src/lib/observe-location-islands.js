import { mountIsland } from "./islands.js";

const selector = '[data-jluxe-island="iran-location-picker"]';

export function mountLocationIslands(load) {
  const mountedRoots = new Map();
  const mountRoot = (element) => {
    if (mountedRoots.has(element)) return;
    mountedRoots.set(element, null);
    mountIsland(element, load).then((unmount) => {
      if (element.isConnected) mountedRoots.set(element, unmount);
      else { mountedRoots.delete(element); unmount(); }
    });
  };
  document.querySelectorAll(selector).forEach(mountRoot);
  const observer = new MutationObserver((records) => {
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
