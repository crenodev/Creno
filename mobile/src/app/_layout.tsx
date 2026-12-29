import "../../global.css";

import {
  Stack,
  usePathname,
} from "expo-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import AnalyticsConsent, {
  type AnalyticsConsentStatus,
} from "../components/AnalyticsConsent";
import AppStripeProvider from "../components/AppStripeProvider";
import { AuthProvider } from "../contexts/AuthContext";
import { LocationProvider } from "../contexts/LocationContext";
import {
  capturePageView,
  disableAnalytics,
  enableAnalytics,
} from "../services/analytics";

export default function RootLayout() {
  const pathname = usePathname();

  const [isAnalyticsEnabled, setIsAnalyticsEnabled] =
    useState(false);

  const lastTrackedPathRef = useRef<
    string | null
  >(null);

  const handleConsentChange = useCallback(
    (
      consentStatus: AnalyticsConsentStatus,
    ) => {
      if (consentStatus === "granted") {
        enableAnalytics();
        setIsAnalyticsEnabled(true);
        return;
      }

      disableAnalytics();
      setIsAnalyticsEnabled(false);
      lastTrackedPathRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!isAnalyticsEnabled) {
      return;
    }

    const safePathname =
      pathname.split("?")[0] ?? pathname;

    if (
      lastTrackedPathRef.current ===
      safePathname
    ) {
      return;
    }

    capturePageView(safePathname);
    lastTrackedPathRef.current = safePathname;
  }, [
    isAnalyticsEnabled,
    pathname,
  ]);

  return (
    <SafeAreaProvider>
      <AppStripeProvider>
        <AuthProvider>
          <LocationProvider>
            <Stack
              screenOptions={{
                headerShown: false,
              }}
            />

            <AnalyticsConsent
              onConsentChange={
                handleConsentChange
              }
            />
          </LocationProvider>
        </AuthProvider>
      </AppStripeProvider>
    </SafeAreaProvider>
  );
}
