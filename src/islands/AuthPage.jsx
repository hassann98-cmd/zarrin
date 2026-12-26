import "../styles/auth-page.css";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { UserRound, ChevronRight, CheckCircle2, Smartphone } from "lucide-react";
import { getThemeSettings } from "../lib/theme-settings.js";
import { getSession, restRequest, siteUrl } from "../lib/api.js";
import { normalizeDigits, normalizePhone } from "../lib/input.js";
import { watchOtpInputViewport } from "../lib/otp-viewport.js";
import { supportsWebOtp } from "../lib/web-otp.js";

// Keep the silent native-autofill fallback alive for the full OTP lifetime;
// older Android/iOS autofill services may update the input without an event.
const OTP_AUTOFILL_SYNC_WINDOW_MS = 120_000;

const POST_AUTH_STORAGE_KEY = "jluxePostAuthDestination";

function safePostAuthCandidate(candidate) {
  if (!candidate || typeof window === "undefined") return "";
  try {
    const home = new URL(siteUrl("home"), window.location.href);
    const destination = new URL(candidate, home);
    const installPath = home.pathname.replace(/\/+$/, "") || "/";
    let decodedPath = destination.pathname.toLowerCase();
    try {
      for (let decodePass = 0; decodePass < 3; decodePass += 1) {
        const decoded = decodeURIComponent(decodedPath);
        if (decoded === decodedPath) break;
        decodedPath = decoded.toLowerCase();
      }
    } catch { /* malformed encodings stay guarded by URL */ }
    const logoutAction = destination.searchParams.getAll("action").some((value) => value.toLowerCase() === "logout");
    if (decodedPath.includes("wp-login.php") || decodedPath.includes("customer-logout") || logoutAction) return "";
    const dashboard = new URL(siteUrl("dashboard"), home);
    const dashboardPath = dashboard.pathname.replace(/\/+$/, "") || "/";
    const path = destination.pathname.replace(/\/+$/, "") || "/";
    const insideInstall = installPath === "/" || path === installPath || path.startsWith(`${installPath}/`);
    const accountRoute = dashboard.origin === home.origin && dashboardPath !== installPath &&
      (path === dashboardPath || path.startsWith(`${dashboardPath}/`));
    const bareAccountRoot = accountRoute && path === dashboardPath && !destination.search && !destination.hash;
    if (destination.origin !== home.origin || destination.username || destination.password || !insideInstall || bareAccountRoot) return "";
    return destination.href;
  } catch { return ""; }
}

function storePostAuthDestination() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search || "");
    const hasExplicitTarget = params.has("redirect_to") || params.has("redirect");
    const candidate = params.get("redirect_to") || params.get("redirect");
    const safe = safePostAuthCandidate(candidate);
    if (safe) window.sessionStorage?.setItem(POST_AUTH_STORAGE_KEY, safe);
    else if (hasExplicitTarget) window.sessionStorage?.removeItem(POST_AUTH_STORAGE_KEY);
  } catch { /* storage may be disabled; URL parameters remain available */ }
}

export function resolvePostAuthUrl() {
  const fallback = siteUrl("home");
  if (typeof window === "undefined") return fallback;
  storePostAuthDestination();
  try {
    const params = new URLSearchParams(window.location.search || "");
    const queryTarget = safePostAuthCandidate(params.get("redirect_to") || params.get("redirect"));
    if (queryTarget) return queryTarget;
    const storedTarget = safePostAuthCandidate(window.sessionStorage?.getItem(POST_AUTH_STORAGE_KEY));
    if (storedTarget) return storedTarget;
    const referrer = safePostAuthCandidate(document.referrer || "");
    return referrer || fallback;
  } catch { return fallback; }
}

export default function AuthPage() {
  const settings = getThemeSettings();
  const smsEnabled = Boolean(settings.sms?.enabled);
  // R70: حالت «ورود فقط با رمز پیامکی» — تبِ نام‌کاربری/رمز کلاً حذف می‌شود.
  const otpOnly = Boolean(settings.auth?.otpOnly) && smsEnabled;
  const canRegister = Boolean(settings.auth?.registrationEnabled);
  const [method, setMethod] = useState(smsEnabled ? "phone" : "username");
  const [mode, setMode] = useState("login");
  const [sent, setSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [login, setLogin] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [authSuccess, setAuthSuccess] = useState(false);
  const otpInput = useRef(null);
  const verifyingOtp = useRef(false);
  const otpRequestReady = useRef(false);
  const pendingWebOtp = useRef("");
  const webOtpController = useRef(null);
  const webOtpGeneration = useRef(0);
  const authSucceeded = useRef(false);
  const successTimer = useRef(0);

  const completeAuth = useCallback(async () => {
    try {
      // Discard the guest bootstrap cached before login. Only a new cookie-backed
      // response can confirm that this browser actually accepted the auth cookie.
      const session = await getSession(true);
      if (session?.auth?.isLoggedIn !== true) {
        throw new Error("نشست ورود برقرار نشد. لطفاً کوکی‌های مرورگر را فعال کنید و دوباره وارد شوید.");
      }
      const destination = resolvePostAuthUrl();
      try { window.sessionStorage?.removeItem(POST_AUTH_STORAGE_KEY); } catch { /* private mode */ }
      window.location.assign(destination);
    } catch (cause) {
      // Reloading remounts this component and resets its refs, so a local ref
      // cannot limit a document-level login loop. Stay here and allow a new OTP.
      authSucceeded.current = false;
      setAuthSuccess(false);
      setSent(false);
      setCode("");
      setError(cause instanceof Error ? cause.message : "بررسی نشست ورود ناموفق بود. دوباره تلاش کنید.");
    }
  }, []);

  const cancelWebOtp = useCallback(() => {
    webOtpGeneration.current += 1;
    webOtpController.current?.abort();
    webOtpController.current = null;
  }, []);

  const verifyOtp = useCallback(
    async (rawCode) => {
      const normalizedPhone = normalizePhone(phone);
      const normalizedCode = normalizeDigits(String(rawCode ?? ""))
        .replace(/[^0-9]/g, "")
        .slice(0, 6);
      if (!normalizedPhone) {
        setError("شماره موبایل معتبر نیست.");
        return;
      }
      if (!/^[0-9]{6}$/.test(normalizedCode)) {
        setError("کد ۶ رقمی پیامک را وارد کنید.");
        return;
      }
      if (authSucceeded.current || verifyingOtp.current) return;
      verifyingOtp.current = true;
      setBusy(true);
      setError("");
      try {
        await restRequest(
          "auth/otp-verify",
          { phone: normalizedPhone, code: normalizedCode },
          { authenticated: false },
        );
        authSucceeded.current = true;
        otpRequestReady.current = false;
        pendingWebOtp.current = "";
        cancelWebOtp();
        setAuthSuccess(true);
        successTimer.current = window.setTimeout(completeAuth, 320);
      } catch (cause) {
        setCode("");
        setError(
          cause instanceof Error ? cause.message : "ارتباط با سرور برقرار نشد.",
        );
        otpInput.current?.focus();
      } finally {
        verifyingOtp.current = false;
        setBusy(false);
      }
    },
    [phone, cancelWebOtp, completeAuth],
  );

  const startWebOtp = useCallback(() => {
    cancelWebOtp();
    if (typeof window === "undefined") return;
    if (!supportsWebOtp(window)) return;
    const credentials = window.navigator.credentials;

    const generation = webOtpGeneration.current;
    const controller = typeof window.AbortController === "function"
      ? new window.AbortController()
      : null;
    webOtpController.current = controller;
    const options = { otp: { transport: ["sms"] } };
    if (controller) options.signal = controller.signal;
    try {
      // Start listening synchronously from the submit gesture, before the server
      // can send the SMS. Other browsers simply use their native one-time-code UI.
      Promise.resolve(credentials.get(options))
        .then((credential) => {
          if (
            generation !== webOtpGeneration.current ||
            controller?.signal.aborted ||
            typeof credential?.code !== "string"
          ) {
            return;
          }
          const receivedCode = normalizeDigits(credential.code)
            .replace(/[^0-9]/g, "")
            .slice(0, 6);
          if (!/^[0-9]{6}$/.test(receivedCode)) return;
          setCode(receivedCode);
          if (otpRequestReady.current) void verifyOtp(receivedCode);
          else pendingWebOtp.current = receivedCode;
        })
        .catch(() => {
          // Unsupported SMS formats and denied browser prompts keep manual entry available.
        });
    } catch {
      // A browser may expose CredentialsContainer without implementing WebOTP.
      cancelWebOtp();
    }
  }, [cancelWebOtp, verifyOtp]);

  useEffect(() => () => {
    cancelWebOtp();
    if (successTimer.current) window.clearTimeout(successTimer.current);
  }, [cancelWebOtp]);

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setOtpCooldown((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (method === "phone" && sent && !busy && !code) otpInput.current?.focus();
  }, [method, sent, busy, code]);

  useEffect(() => {
    if (method !== "phone" || !sent || authSuccess) return undefined;
    return watchOtpInputViewport(otpInput.current, window);
  }, [method, sent, authSuccess]);

  const syncOtpFromDom = useCallback(() => {
    const input = otpInput.current;
    if (!input) return;
    const nextCode = normalizeDigits(input.value)
      .replace(/[^0-9]/g, "")
      .slice(0, 6);
    if (input.value !== nextCode) input.value = nextCode;
    setCode((currentCode) => currentCode === nextCode ? currentCode : nextCode);
    if (nextCode) setError((currentError) => currentError ? "" : currentError);
    if (nextCode.length === 6) void verifyOtp(nextCode);
  }, [verifyOtp]);

  useEffect(() => {
    if (method !== "phone" || !sent || authSuccess) return undefined;
    const input = otpInput.current;
    if (!input) return undefined;

    let active = true;
    const pollTimer = window.setInterval(() => {
      if (active) syncOtpFromDom();
    }, 180);
    const stopTimer = window.setTimeout(
      () => window.clearInterval(pollTimer),
      OTP_AUTOFILL_SYNC_WINDOW_MS,
    );
    const handleVisibility = () => {
      if (document.visibilityState === "visible") syncOtpFromDom();
    };
    input.addEventListener("focus", syncOtpFromDom);
    input.addEventListener("animationstart", syncOtpFromDom);
    window.addEventListener("focus", syncOtpFromDom);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      window.clearTimeout(stopTimer);
      input.removeEventListener("focus", syncOtpFromDom);
      input.removeEventListener("animationstart", syncOtpFromDom);
      window.removeEventListener("focus", syncOtpFromDom);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [method, sent, authSuccess, syncOtpFromDom]);

  function handleOtpInput(event) {
    const input = event.currentTarget;
    const nextCode = normalizeDigits(input.value)
      .replace(/[^0-9]/g, "")
      .slice(0, 6);
    if (input.value !== nextCode) input.value = nextCode;
    setCode(nextCode);
    if (error) setError("");
    if (nextCode.length === 6) void verifyOtp(nextCode);
  }

  async function submit(event) {
    event.preventDefault();
    if (method === "phone" && sent) {
      // Some SMS/browser autofill surfaces update the native input value without
      // firing React's input/change event. Read the live control before verifying.
      const submittedCode = otpInput.current ? otpInput.current.value : code;
      await verifyOtp(submittedCode);
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (method === "phone") {
        const normalizedPhone = normalizePhone(phone);
        if (!normalizedPhone) throw new Error("شماره موبایل معتبر نیست.");
        otpRequestReady.current = false;
        pendingWebOtp.current = "";
        startWebOtp();
        const otpResponse = await restRequest(
          "auth/otp-request",
          { phone: normalizedPhone },
          { authenticated: false },
        );
        otpRequestReady.current = true;
        setOtpCooldown(Number(otpResponse?.expiresIn) > 0 ? Number(otpResponse.expiresIn) : 120);
        setSent(true);
        const pendingCode = pendingWebOtp.current;
        pendingWebOtp.current = "";
        setCode(pendingCode);
        if (pendingCode) void verifyOtp(pendingCode);
        return;
      } else if (mode === "register" && canRegister) {
        await restRequest(
          "auth/register",
          { username, email, password },
          { authenticated: false },
        );
      } else {
        await restRequest(
          "auth/login",
          { login, password },
          { authenticated: false },
        );
      }
      await completeAuth();
    } catch (cause) {
      if (method === "phone" && !sent) {
        otpRequestReady.current = false;
        pendingWebOtp.current = "";
        cancelWebOtp();
      }
      setError(
        cause instanceof Error ? cause.message : "ارتباط با سرور برقرار نشد.",
      );
    } finally {
      if (!verifyingOtp.current) setBusy(false);
    }
  }

  async function resendOtp() {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone || busy || otpCooldown > 0) return;
    setBusy(true);
    setError("");
    setCode("");
    otpRequestReady.current = false;
    pendingWebOtp.current = "";
    startWebOtp();
    try {
      const otpResponse = await restRequest(
        "auth/otp-request",
        { phone: normalizedPhone },
        { authenticated: false },
      );
      otpRequestReady.current = true;
      setOtpCooldown(Number(otpResponse?.expiresIn) > 0 ? Number(otpResponse.expiresIn) : 120);
      const pendingCode = pendingWebOtp.current;
      pendingWebOtp.current = "";
      if (pendingCode) {
        setCode(pendingCode);
        void verifyOtp(pendingCode);
      } else {
        otpInput.current?.focus();
      }
    } catch (cause) {
      otpRequestReady.current = false;
      pendingWebOtp.current = "";
      cancelWebOtp();
      setError(cause instanceof Error ? cause.message : "ارسال مجدد ناموفق بود.");
    } finally {
      if (!verifyingOtp.current) setBusy(false);
    }
  }

  function changeMethod(next) {
    cancelWebOtp();
    setMethod(next);
    setSent(false);
    setOtpCooldown(0);
    otpRequestReady.current = false;
    pendingWebOtp.current = "";
    setCode("");
    setError("");
    setPassword("");
  }

  return (
    <main className="jluxe-auth-screen" dir="rtl">
      <section className="jluxe-auth-card" aria-labelledby="jluxe-auth-title">
        <a className="jluxe-auth-back" href={resolvePostAuthUrl()}>
          <ChevronRight size={16} aria-hidden="true" /> بازگشت به فروشگاه
        </a>
        <div className="jluxe-auth-brand">
          <UserRound size={28} aria-hidden="true" />
        </div>
        <h1 id="jluxe-auth-title">
          {authSuccess
            ? "ورود با موفقیت انجام شد"
            : smsEnabled
              ? "ورود و عضویت با موبایل"
              : canRegister
                ? "ورود و عضویت"
                : "ورود به حساب کاربری"}
        </h1>
        {authSuccess ? (
          <div className="jluxe-auth-success" role="status" aria-live="polite">
            <span className="jluxe-auth-success-mark" aria-hidden="true">
              <CheckCircle2 size={30} strokeWidth={2.1} />
            </span>
            <p className="jluxe-auth-success-title">شمارهٔ شما با موفقیت تأیید شد.</p>
            <p className="jluxe-auth-success-copy">در حال انتقال امن به فروشگاه…</p>
            <span className="jluxe-auth-success-progress" aria-hidden="true">
              <span />
            </span>
          </div>
        ) : (
          <>
        {smsEnabled && !otpOnly && (
          <div className="jluxe-auth-tabs" aria-label="روش ورود">
            <button
              type="button"
              aria-pressed={method === "phone"}
              disabled={busy}
              onClick={() => changeMethod("phone")}
            >
              شماره موبایل
            </button>
            <button
              type="button"
              aria-pressed={method === "username"}
              disabled={busy}
              onClick={() => changeMethod("username")}
            >
              نام کاربری
            </button>
          </div>
        )}
        {method === "username" && canRegister && !otpOnly && (
          <div className="jluxe-auth-tabs" aria-label="ورود یا ثبت‌نام">
            <button
              type="button"
              aria-pressed={mode === "login"}
              disabled={busy}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              ورود
            </button>
            <button
              type="button"
              aria-pressed={mode === "register"}
              disabled={busy}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              ثبت‌نام
            </button>
          </div>
        )}
        <form onSubmit={submit} aria-busy={busy}>
          {method === "phone" ? (
            <>
              <label htmlFor="jluxe-auth-phone">شماره موبایل</label>
              <input
                id="jluxe-auth-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                dir="ltr"
                required
                maxLength={64}
                value={phone}
                disabled={busy || sent}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="09121234567"
              />
              {sent && (
                <>
                  <div className="jluxe-auth-otp-note" id="jluxe-auth-otp-note" role="status" aria-live="polite">
                    <span className="jluxe-auth-otp-note-icon" aria-hidden="true">
                      <Smartphone size={17} />
                    </span>
                    <span className="jluxe-auth-otp-note-copy">
                      <strong>کد تأیید ارسال شد</strong>
                      <small>تا دو دقیقه معتبر است؛ کد شش‌رقمی را وارد کنید.</small>
                    </span>
                  </div>
                  <label htmlFor="jluxe-auth-code">کد تأیید</label>
                  <input
                    ref={otpInput}
                    id="jluxe-auth-code"
                    name="one-time-code"
                    className="jluxe-auth-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    aria-describedby={
                      error
                        ? "jluxe-auth-otp-note jluxe-auth-error"
                        : "jluxe-auth-otp-note"
                    }
                    aria-label="کد شش رقمی پیامک"
                    dir="ltr"
                    required
                    autoFocus
                    value={code}
                    disabled={busy}
                    onInput={handleOtpInput}
                    onChange={handleOtpInput}
                    onFocus={syncOtpFromDom}
                    onAnimationStart={syncOtpFromDom}
                    placeholder="••••••"
                  />
                  <div className="jluxe-auth-otp-actions">
                    <button
                      className="jluxe-auth-text-button"
                      type="button"
                      disabled={busy || otpCooldown > 0}
                      onClick={() => void resendOtp()}
                    >
                      {otpCooldown > 0
                        ? `ارسال مجدد (${`${Math.floor(otpCooldown / 60)}:${String(otpCooldown % 60).padStart(2, "0")}`.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[digit])})`
                        : "ارسال مجدد کد"}
                    </button>
                    <button
                      className="jluxe-auth-text-button"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        cancelWebOtp();
                        setSent(false);
                        setOtpCooldown(0);
                        otpRequestReady.current = false;
                        pendingWebOtp.current = "";
                        setCode("");
                        setError("");
                      }}
                    >
                      تغییر شماره موبایل
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              {mode === "register" && canRegister ? (
                <>
                  <label htmlFor="jluxe-auth-username">نام کاربری</label>
                  <input
                    id="jluxe-auth-username"
                    autoComplete="username"
                    dir="ltr"
                    required
                    minLength={3}
                    maxLength={60}
                    value={username}
                    disabled={busy}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                  <label htmlFor="jluxe-auth-email">ایمیل</label>
                  <input
                    id="jluxe-auth-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    required
                    maxLength={100}
                    value={email}
                    disabled={busy}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </>
              ) : (
                <>
                  <label htmlFor="jluxe-auth-login">نام کاربری یا ایمیل</label>
                  <input
                    id="jluxe-auth-login"
                    autoComplete="username"
                    dir="ltr"
                    required
                    maxLength={100}
                    value={login}
                    disabled={busy}
                    onChange={(event) => setLogin(event.target.value)}
                  />
                </>
              )}
              <label htmlFor="jluxe-auth-password">
                رمز عبور
                {mode === "register" && canRegister
                  ? " (حداقل ۱۲ کاراکتر)"
                  : ""}
              </label>
              <input
                id="jluxe-auth-password"
                type="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                dir="ltr"
                required
                minLength={mode === "register" && canRegister ? 12 : undefined}
                maxLength={1024}
                value={password}
                disabled={busy}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}
          {error && (
            <p id="jluxe-auth-error" className="jluxe-auth-error" role="alert">
              {error}
            </p>
          )}
          <button className="jluxe-auth-submit" type="submit" disabled={busy}>
            {busy
              ? "در حال بررسی…"
              : method === "phone"
                ? sent
                  ? "تأیید کد"
                  : "دریافت کد ورود / عضویت"
                : mode === "register" && canRegister
                  ? "ساخت حساب"
                  : "ورود"}
          </button>
        </form>
        {method !== "phone" && (
          <a className="jluxe-auth-recovery" href={siteUrl("lost_password")}>
            رمز عبور را فراموش کرده‌اید؟
          </a>
        )}
          </>
        )}
      </section>
    </main>
  );
}
