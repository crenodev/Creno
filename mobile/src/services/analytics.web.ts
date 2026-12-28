import posthog from "posthog-js";

type AnalyticsProperties =
  Record<string, string | number | boolean | null | undefined>;

const posthogKey =
  process.env.EXPO_PUBLIC_POSTHOG_KEY;

const posthogHost =
  process.env.EXPO_PUBLIC_POSTHOG_HOST;

let initialized = false;
let analyticsEnabled = false;

function canUseAnalytics(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(posthogKey) &&
    Boolean(posthogHost)
  );
}

export function initAnalytics() {
  if (
    initialized ||
    !canUseAnalytics() ||
    !posthogKey ||
    !posthogHost
  ) {
    return;
  }

  posthog.init(posthogKey, {
    api_host: posthogHost,
    autocapture: false,
    rageclick: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_surveys_automatic_display: true,
    person_profiles: "never",
  });

  initialized = true;
}

export function enableAnalytics() {
  initAnalytics();

  if (!initialized) {
    return;
  }

  analyticsEnabled = true;
  posthog.opt_in_capturing();
}

export function disableAnalytics() {
  analyticsEnabled = false;

  if (!initialized) {
    return;
  }

  posthog.opt_out_capturing();
  posthog.stopSessionRecording();
}

export function capturePageView(
  pathname: string,
) {
  if (!analyticsEnabled) {
    return;
  }

  const safePathname =
    pathname.split("?")[0] ?? pathname;

  posthog.capture("$pageview", {
    pathname: safePathname,
  });
}

export function captureEvent(
  event: string,
  properties?: AnalyticsProperties,
) {
  if (!analyticsEnabled) {
    return;
  }

  posthog.capture(
    event,
    properties,
  );
}

