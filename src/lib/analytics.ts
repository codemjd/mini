import posthog from "posthog-js";

const projectToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN?.trim();
const apiHost = import.meta.env.VITE_POSTHOG_HOST?.trim();

export const analyticsEnabled = Boolean(projectToken && apiHost);

if (analyticsEnabled && projectToken && apiHost) {
  posthog.init(projectToken, {
    api_host: apiHost,
    defaults: "2026-08-30",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: false,
    disable_session_recording: true,
    persistence: "memory",
  });
}

export function captureEvent(
  eventName: string,
  properties: Record<string, string | number | boolean> = {},
): void {
  if (!analyticsEnabled) return;
  posthog.capture(eventName, properties);
}

export function identifyUser(userId: string): void {
  if (!analyticsEnabled || !userId) return;
  posthog.identify(userId);
}

export function resetUser(): void {
  if (!analyticsEnabled) return;
  posthog.reset();
}
