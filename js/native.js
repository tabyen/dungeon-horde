// Seam between the web game and a native shell (the Swift app in apple/).
// On the open web every call is a no-op and storage is plain localStorage.
// Inside the app, window.webkit.messageHandlers.crawler is present, the shell
// injects __CRAWLER_NATIVE (platform) and __CRAWLER_NATIVE_STATE (a snapshot of
// natively persisted keys), and writes are mirrored to the native store so best
// runs survive a WKWebView data purge.

function bridge() {
  try {
    return window.webkit?.messageHandlers?.crawler || null;
  } catch {
    return null;
  }
}

function post(type, payload) {
  const b = bridge();
  if (!b) return false;
  try {
    b.postMessage({ type, ...payload });
    return true;
  } catch {
    return false;
  }
}

const nativeState = (typeof window !== "undefined" && window.__CRAWLER_NATIVE_STATE) || null;

export const native = {
  get active() {
    return Boolean(bridge());
  },
  get platform() {
    return (typeof window !== "undefined" && window.__CRAWLER_NATIVE?.platform) || "web";
  },
  haptic(kind) {
    post("haptic", { kind });
  },
  keepAwake(on) {
    post("keepAwake", { on: Boolean(on) });
  },
  share(text) {
    return post("share", { text: String(text) });
  },
  openExternal(url) {
    return post("openExternal", { url: String(url) });
  },
};

export const store = {
  get(key) {
    if (nativeState && key in nativeState) return nativeState[key];
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    const v = String(value);
    if (nativeState) nativeState[key] = v;
    try {
      localStorage.setItem(key, v);
    } catch {
      /* storage may be unavailable */
    }
    post("save", { key, value: v });
  },
  remove(key) {
    if (nativeState) delete nativeState[key];
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage may be unavailable */
    }
    post("save", { key, value: null });
  },
};
