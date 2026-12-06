export function getThemeSettings() {
  if (typeof window === "undefined") return {};
  const settings = window.JLuxeThemeSettings ?? {};
  const checkoutChrome = window.JLuxeCheckoutChromeSettings;
  if (checkoutChrome && typeof checkoutChrome === "object") Object.assign(settings, checkoutChrome);
  return settings;
}
export { getThemeSettings as g };
