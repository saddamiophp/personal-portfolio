/**
 * Custom analytics events (REQ-019). Cookieless: events go to Vercel Web
 * Analytics through window.va (queued by <Analytics /> in app/layout.tsx) and
 * are mirrored as a DOM CustomEvent so tests can observe them. No personal data.
 */
export const ANALYTICS_EVENT_NAME = "portfolio:analytics";

type VaWindow = Window & {
  va?: (cmd: "event", payload: { name: string; data?: unknown }) => void;
};

function emit(name: string, props?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent(ANALYTICS_EVENT_NAME, { detail: { name, ...props } }),
    );
    (window as VaWindow).va?.(
      "event",
      props ? { name, data: props } : { name },
    );
  } catch {
    // Analytics must never break the page.
  }
}

export function track(name: string) {
  emit(name);
}

export function trackEvent(
  name: string,
  props?: Record<string, string | number | boolean>,
) {
  emit(name, props);
}
