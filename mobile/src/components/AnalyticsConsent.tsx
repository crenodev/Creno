export type AnalyticsConsentStatus =
  | "granted"
  | "denied"
  | null;

type AnalyticsConsentProps = {
  onConsentChange: (
    status: AnalyticsConsentStatus,
  ) => void;
};

export default function AnalyticsConsent(
  _props: AnalyticsConsentProps,
) {
  return null;
}

