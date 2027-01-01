import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import React, { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { JSDOM } from "jsdom";
import jquery from "jquery";

let server, AuthPage, resolvePostAuthUrl;
before(async () => {
  // Transform the actual JSX source, with no HTTP listener and no HMR server.
  server = await createServer({
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  ({ default: AuthPage, resolvePostAuthUrl } = await server.ssrLoadModule(
    "/src/islands/AuthPage.jsx",
  ));
});
after(async () => {
  await server?.close();
  delete globalThis.window;
});

function authMarkup({ sms = false, registration = false } = {}) {
  globalThis.window = {
    location: { href: "https://shop.test/store/customer-zone/" },
    JLuxeThemeSettings: {
      sms: { enabled: sms },
      auth: { registrationEnabled: registration },
      urls: {
        home: "https://shop.test/store/",
        lost_password: "https://shop.test/store/customer-zone/recover/",
      },
    },
  };
  return renderToStaticMarkup(React.createElement(AuthPage));
}

test("R08/R09 guest auth exposes the actual native recovery URL and labeled inputs", () => {
  const html = authMarkup();
  assert.match(
    html,
    /href="https:\/\/shop.test\/store\/customer-zone\/recover\/"/,
  );
  assert.match(html, /autoComplete="current-password"/i);
  assert.match(html, /for="jluxe-auth-login"/);
});

test("R13 disabled registration hides the registration control", () => {
  assert.doesNotMatch(authMarkup(), /ثبت‌نام/);
  assert.match(authMarkup({ registration: true }), /ثبت‌نام/);
});

test("R98 login UI omits the redundant hint and retains OTP autofill support", () => {
  assert.doesNotMatch(authMarkup(), /id="jluxe-auth-phone"/);
  const html = authMarkup({ sms: true, registration: false });
  assert.match(html, /id="jluxe-auth-phone"/);
  assert.match(html, /type="tel"/);
  const authSource = fs.readFileSync(new URL("../src/islands/AuthPage.jsx", import.meta.url), "utf8");
  assert.match(authSource, /name="one-time-code"/);
  assert.match(authSource, /autoComplete="one-time-code"/);
  assert.match(authSource, /OTP_AUTOFILL_SYNC_WINDOW_MS = 120_000/);
  assert.match(authSource, /jluxe-auth-otp-note jluxe-auth-error/);
  assert.match(authSource, /id="jluxe-auth-error" className="jluxe-auth-error" role="alert"/);
  assert.doesNotMatch(authSource, /maxLength=\{6\}|pattern="\[0-9\]\{6\}"/, "native and Google OTP autofill must not be pre-truncated by HTML validation");
  assert.doesNotMatch(html, /ورود پیامکی فقط برای حساب‌های موجود/);
  assert.doesNotMatch(authSource, /jluxe-auth-hint|با کد درست/);
});

test("R128 credential form limits mirror server bounds without truncating OTP autofill", () => {
  const field = (html, id) => html.match(new RegExp(`<input\\b(?=[^>]*\\bid="${id}")[^>]*>`))?.[0] || "";
  const loginHtml = authMarkup();
  assert.match(field(loginHtml, "jluxe-auth-login"), /maxLength="100"/);
  assert.match(field(loginHtml, "jluxe-auth-password"), /maxLength="1024"/);

  const authSource = fs.readFileSync(new URL("../src/islands/AuthPage.jsx", import.meta.url), "utf8");
  assert.match(authSource, /id="jluxe-auth-username"[\s\S]*?maxLength=\{60\}/);
  assert.match(authSource, /id="jluxe-auth-email"[\s\S]*?maxLength=\{100\}/);
  assert.match(authSource, /minLength=\{mode === "register" && canRegister \? 12/);
  assert.match(authSource, /maxLength=\{1024\}/);

  const phoneHtml = authMarkup({ sms: true });
  assert.match(field(phoneHtml, "jluxe-auth-phone"), /maxLength="64"/);
  assert.doesNotMatch(phoneHtml, /jluxe-auth-recovery/, "phone/OTP screens do not advertise a password reset link");
  assert.match(loginHtml, /jluxe-auth-recovery/, "password login retains the recovery link");
  assert.doesNotMatch(authSource, /maxLength=\{6\}|pattern="\[0-9\]\{6\}"/, "OS/Google OTP autofill is not truncated or rejected by a six-character HTML cap");
});

test("R98 post-login redirect defaults to home, preserves safe checkout, and rejects external or out-of-install URLs", () => {
  const settings = {
    urls: {
      home: "https://shop.test/store/",
      dashboard: "https://shop.test/store/customer-zone/",
    },
  };
  globalThis.window = {
    location: {
      href: "https://shop.test/store/customer-zone/?redirect_to=%2Fstore%2Fcheckout%2F",
      search: "?redirect_to=%2Fstore%2Fcheckout%2F",
    },
    JLuxeThemeSettings: settings,
  };
  assert.equal(
    resolvePostAuthUrl(),
    "https://shop.test/store/checkout/",
    "a local checkout return target preserves the purchase flow",
  );
  globalThis.window.location.search = "";
  assert.equal(
    resolvePostAuthUrl(),
    settings.urls.home,
    "normal login lands on the store homepage",
  );
  globalThis.window.location.search =
    "?redirect_to=https%3A%2F%2Fevil.test%2Fcollect";
  assert.equal(
    resolvePostAuthUrl(),
    settings.urls.home,
    "an external redirect target falls back to the store homepage",
  );
  globalThis.window.location.search = "?redirect=%2Fevil%2Fpath";
  assert.equal(
    resolvePostAuthUrl(),
    settings.urls.home,
    "same-origin paths outside the WordPress installation are rejected",
  );
  globalThis.window.location.search =
    "?redirect_to=%2Fstore%2Fcustomer-zone%2F";
  assert.equal(
    resolvePostAuthUrl(),
    settings.urls.home,
    "the bare login/dashboard root is not used as a post-login target",
  );
  for (const path of [
    "/store/customer-zone/orders/",
    "/store/customer-zone/view-order/123/",
    "/store/customer-zone/edit-address/",
    "/store/checkout/",
  ]) {
    globalThis.window.location.search = `?redirect_to=${encodeURIComponent(path)}`;
    assert.equal(
      resolvePostAuthUrl(),
      new URL(path, settings.urls.home).href,
      `valid deep-link target ${path} is preserved after login`,
    );
  }
  globalThis.window.location.search =
    "?redirect_to=%2Fstore%2Fcustomer-zone%2F%3Fview%3Dorders";
  assert.equal(
    resolvePostAuthUrl(),
    "https://shop.test/store/customer-zone/?view=orders",
    "a useful query on the account root is preserved",
  );
  for (const target of [
    "/store/wp-login.php?action=login",
    "/store/%2577p-login.php?action=login",
    "/store/customer-logout/",
    "/store/?action=logout",
  ]) {
    globalThis.window.location.search = `?redirect_to=${encodeURIComponent(target)}`;
    assert.equal(resolvePostAuthUrl(), settings.urls.home, `logout/login endpoint rejected: ${target}`);
  }
  globalThis.window.location.search = `?redirect_to=${encodeURIComponent("/store/product/item/?color=blue#sec-reviews")}`;
  assert.equal(resolvePostAuthUrl(), "https://shop.test/store/product/item/?color=blue#sec-reviews", "product review deep link is retained");
});

test("post-login destination persists through refresh, keeps Persian query/hash, and rejects external referrers", () => {
  const values = new Map();
  const target = "/store/محصول/?راهنما=فارسی#sec-reviews";
  globalThis.window = {
    location: {
      href: `https://shop.test/store/customer-zone/?redirect_to=${encodeURIComponent(target)}`,
      search: `?redirect_to=${encodeURIComponent(target)}`,
    },
    sessionStorage: {
      setItem: (key, value) => values.set(key, value),
      getItem: (key) => values.get(key) || null,
      removeItem: (key) => values.delete(key),
    },
    JLuxeThemeSettings: { urls: { home: "https://shop.test/store/", dashboard: "https://shop.test/store/customer-zone/" } },
  };
  globalThis.document = { referrer: "https://evil.test/steal" };
  assert.equal(resolvePostAuthUrl(), new URL(target, "https://shop.test/store/").href);
  assert.equal(values.get("jluxePostAuthDestination"), new URL(target, "https://shop.test/store/").href);
  globalThis.window.location.search = "";
  assert.equal(resolvePostAuthUrl(), new URL(target, "https://shop.test/store/").href, "saved intent survives a page reload or tab switch");
  values.clear();
  assert.equal(resolvePostAuthUrl(), "https://shop.test/store/", "external referrer is rejected safely");
  globalThis.document = { referrer: "https://shop.test/store/product/?variant=آبی#sec-reviews" };
  assert.equal(resolvePostAuthUrl(), new URL("/store/product/?variant=آبی#sec-reviews", "https://shop.test/store/").href, "same-origin referrer keeps query and anchor");
  delete globalThis.document;
});

for (const sessionAccepted of [true, false]) {
test(`R98 OTP retry and autofill with cookie session ${sessionAccepted ? "accepted" : "rejected"}`, async () => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', {
    url: "https://shop.test/store/customer-zone/?redirect_to=%2Fstore%2Fcheckout%2F",
    pretendToBeVisual: true,
  });
  const targetWindow = dom.window;
  let redirectedTo = "";
  const location = {
    href: targetWindow.location.href,
    origin: targetWindow.location.origin,
    protocol: targetWindow.location.protocol,
    host: targetWindow.location.host,
    hostname: targetWindow.location.hostname,
    port: targetWindow.location.port,
    pathname: targetWindow.location.pathname,
    search: targetWindow.location.search,
    hash: targetWindow.location.hash,
    assign: (url) => (redirectedTo = String(url)),
  };
  let resolveWebOtp;
  const credentialRequests = [];
  const credentials = {
    get(options) {
      credentialRequests.push(options);
      return new Promise((resolve) => {
        resolveWebOtp = resolve;
      });
    },
  };
  const navigator = new Proxy(targetWindow.navigator, {
    get(target, property) {
      if (property === "credentials") return credentials;
      return Reflect.get(target, property, target);
    },
  });
  const browserWindow = new Proxy(targetWindow, {
    get(target, property) {
      if (property === "location") return location;
      if (property === "navigator") return navigator;
      if (property === "isSecureContext") return true;
      return Reflect.get(target, property, target);
    },
    has(target, property) {
      return property === "OTPCredential" || Reflect.has(target, property);
    },
  });
  targetWindow.JLuxeThemeSettings = {
    sms: { enabled: true },
    auth: { registrationEnabled: false, otpOnly: false },
    rest: {
      root: "https://shop.test/wp-json/jluxe/v1/",
      sessionUrl: "https://shop.test/wp-admin/admin-ajax.php",
    },
    urls: {
      home: "https://shop.test/store/",
      dashboard: "https://shop.test/store/customer-zone/",
      lost_password: "https://shop.test/store/customer-zone/recover/",
    },
  };

  const names = [
    "window",
    "document",
    "navigator",
    "HTMLElement",
    "HTMLInputElement",
    "Node",
    "Event",
    "IS_REACT_ACT_ENVIRONMENT",
    "fetch",
  ];
  const descriptors = new Map(
    names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  const requests = [];
  globalThis.window = browserWindow;
  globalThis.document = targetWindow.document;
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    enumerable: true,
    writable: true,
    value: navigator,
  });
  globalThis.HTMLElement = targetWindow.HTMLElement;
  globalThis.HTMLInputElement = targetWindow.HTMLInputElement;
  globalThis.Node = targetWindow.Node;
  globalThis.Event = targetWindow.Event;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let sessionChecks = 0;
  globalThis.fetch = async (url, init) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/admin-ajax.php")) {
      sessionChecks += 1;
      assert.equal(init.body.get("action"), "jluxe_session");
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { auth: { isLoggedIn: sessionChecks > 1 && sessionAccepted } } }),
      };
    }
    const body = JSON.parse(init.body);
    requests.push({ path, body });
    if (path.endsWith("/auth/otp-request")) {
      return { ok: true, status: 200, json: async () => ({ sent: true }) };
    }
    if (body.code === "111111") {
      return {
        ok: false,
        status: 400,
        json: async () => ({ message: "کد وارد شده اشتباه است." }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ success: true }) };
  };

  const { createRoot } = await import("react-dom/client");
  const root = createRoot(targetWindow.document.getElementById("root"));
  const changeValue = (input, value) => {
    Object.getOwnPropertyDescriptor(
      targetWindow.HTMLInputElement.prototype,
      "value",
    ).set.call(input, value);
    input.dispatchEvent(new targetWindow.Event("input", { bubbles: true }));
  };
  try {
    const { getSession } = await server.ssrLoadModule("/src/lib/api.js");
    assert.equal((await getSession(true)).auth.isLoggedIn, false, "prime a cached guest session before OTP");
    await act(async () => root.render(React.createElement(AuthPage)));
    const phone = targetWindow.document.getElementById("jluxe-auth-phone");
    const form = targetWindow.document.querySelector("form");
    await act(async () => {
      changeValue(phone, "09120000000");
      form.dispatchEvent(
        new targetWindow.Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    assert.equal(requests[0].path.endsWith("/auth/otp-request"), true);
    assert.equal(credentialRequests.length, 1);
    assert.deepEqual(credentialRequests[0].otp.transport, ["sms"]);

    await act(async () => {
      resolveWebOtp({ code: "111111" });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    assert.equal(requests[1].body.code, "111111");
    assert.match(
      targetWindow.document.querySelector('[role="alert"]').textContent,
      /کد وارد شده اشتباه است/,
    );
    const codeInput = targetWindow.document.getElementById("jluxe-auth-code");
    assert.equal(codeInput.value, "", "wrong OTP is cleared for a fresh attempt");
    assert.equal(redirectedTo, "", "wrong OTP never redirects or authenticates");

    await act(async () => {
      // Google/OS SMS suggestions can set the native value without dispatching
      // input or change; the short DOM sync must still verify the selected code.
      codeInput.value = "۱۲۳ ۴۵۶";
      await new Promise((resolve) => setTimeout(resolve, 240));
    });
    assert.equal(codeInput.value, "123456", "silent OS autofill is normalized and reflected by React");
    assert.equal(requests[2].body.code, "123456");
    assert.match(
      targetWindow.document.querySelector(".jluxe-auth-success")?.textContent ?? "",
      /با موفقیت تأیید شد|ورود با موفقیت انجام شد/,
      "a verified code shows a clear, accessible success state before navigation",
    );
    assert.equal(redirectedTo, "", "the success state gets time to be read before the redirect");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1050));
    });
    assert.equal(
      redirectedTo,
      sessionAccepted ? "https://shop.test/store/checkout/" : "",
      "only a confirmed cookie session returns to checkout",
    );
    assert.equal(sessionChecks, 2, "post-login identity must bypass the cached guest response");
    if (!sessionAccepted) {
      assert.match(targetWindow.document.querySelector('[role="alert"]').textContent, /نشست ورود برقرار نشد/);
      assert.ok(targetWindow.document.getElementById("jluxe-auth-phone"));
      assert.equal(targetWindow.document.querySelector(".jluxe-auth-success"), null);
    }
  } finally {
    await act(async () => root.unmount());
    targetWindow.close();
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});

}

test("R19 actual classic WooCommerce script accepts AJAX-mode variation JSON false", () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="variations_form" data-product_variations="false"><input class="qty" type="number" value="1"><input name="variation_id" value="0"></form></body></html>',
    {
      url: "https://shop.test/store/product/test/",
      pretendToBeVisual: true,
      runScripts: "outside-only",
    },
  );
  const window = dom.window;
  window.jQuery = jquery(window);
  window.JLuxeThemeSettings = {
    urls: { home: "https://shop.test/store/" },
    shopUrl: "https://shop.test/store/catalog/",
  };
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  try {
    window.eval(
      fs.readFileSync(
        new URL("../assets/js/storefront-utils.js", import.meta.url),
        "utf8",
      ),
    );
    assert.doesNotThrow(() =>
      window.eval(
        fs.readFileSync(
          new URL("../assets/js/woocommerce.js", import.meta.url),
          "utf8",
        ),
      ),
    );
  } finally {
    window.close();
  }
});

test("Every maintained classic JavaScript file parses in Node", () => {
  const folder = new URL("../assets/js/", import.meta.url);
  for (const name of fs
    .readdirSync(folder)
    .filter((name) => name.endsWith(".js"))) {
    const result = spawnSync(
      process.execPath,
      ["--check", new URL(name, folder).pathname],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, `${name}: ${result.stderr}`);
  }
});

test("Modal focus moves in, wraps Tab, handles Escape, and returns to the trigger", async () => {
  const { activateDialog } = await import("../src/lib/input.js");
  const dom = new JSDOM(
    '<button id="trigger">Open</button><div id="dialog" role="dialog" aria-modal="true"><button id="first">First</button><input id="last"><button hidden>Hidden</button></div>',
    { pretendToBeVisual: true },
  );
  const doc = dom.window.document;
  doc.getElementById("trigger").focus();
  let closed = false;
  const release = activateDialog(doc.getElementById("dialog"), () => {
    closed = true;
  });
  assert.equal(doc.activeElement.id, "first");
  doc.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(doc.activeElement.id, "last");
  doc.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.equal(doc.activeElement.id, "first");
  doc.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  assert.equal(closed, true);
  release();
  assert.equal(doc.activeElement.id, "trigger");
  dom.window.close();
});
