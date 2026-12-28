type AnalyticsProperties =
  Record<string, string | number | boolean | null | undefined>;

export function initAnalytics() {}

export function enableAnalytics() {}

export function disableAnalytics() {}

export function capturePageView(
  _pathname: string,
) {}

export function captureEvent(
  _event: string,
  _properties?: AnalyticsProperties,
) {}

