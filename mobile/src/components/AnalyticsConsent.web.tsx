import {
  useEffect,
  useState,
} from "react";
import {
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { AnalyticsConsentStatus } from "./AnalyticsConsent";

const CONSENT_STORAGE_KEY =
  "creno_analytics_consent";

type AnalyticsConsentProps = {
  onConsentChange: (
    status: AnalyticsConsentStatus,
  ) => void;
};

function parseConsent(
  value: string | null,
): AnalyticsConsentStatus {
  if (value === "granted") {
    return "granted";
  }

  if (value === "denied") {
    return "denied";
  }

  return null;
}

export default function AnalyticsConsent({
  onConsentChange,
}: AnalyticsConsentProps) {
  const [consent, setConsent] =
    useState<AnalyticsConsentStatus>(
      null,
    );

  const [isPanelOpen, setIsPanelOpen] =
    useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined"
    ) {
      onConsentChange(null);
      return;
    }

    const storedConsent =
      parseConsent(
        window.localStorage.getItem(
          CONSENT_STORAGE_KEY,
        ),
      );

    setConsent(storedConsent);
    onConsentChange(storedConsent);
  }, [onConsentChange]);

  function applyConsent(
    nextConsent: Exclude<
      AnalyticsConsentStatus,
      null
    >,
  ) {
    if (
      typeof window === "undefined"
    ) {
      return;
    }

    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      nextConsent,
    );

    setConsent(nextConsent);
    onConsentChange(nextConsent);
    setIsPanelOpen(false);
  }

  if (consent === null) {
    return (
      <View
        className="shadow-lg"
        style={{
          position: "absolute",
          bottom: 20,
          left: 20,
          right: 20,
          backgroundColor: "#ffffff",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#e5e5e5",
          padding: 16,
          zIndex: 1000,
          maxWidth: 560,
          alignSelf: "center",
        }}
      >
        <Text
          style={{
            color: "#111111",
            fontSize: 16,
            fontWeight: "700",
          }}
        >
          Statistiques de visite
        </Text>

        <Text
          style={{
            color: "#525252",
            marginTop: 8,
            lineHeight: 20,
          }}
        >
          CRÉNO peut mesurer
          uniquement les pages vues et
          quelques événements anonymes
          pour améliorer le service.
        </Text>

        <View className="mt-4 flex-row gap-3">
          <TouchableOpacity
            className="flex-1 items-center rounded-xl border border-neutral-300 px-4 py-3"
            onPress={() =>
              applyConsent("denied")
            }
          >
            <Text
              style={{
                color: "#111111",
                fontWeight: "700",
              }}
            >
              Refuser
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="flex-1 items-center rounded-xl bg-creno-lime px-4 py-3"
            onPress={() =>
              applyConsent("granted")
            }
          >
            <Text
              style={{
                color: "#111111",
                fontWeight: "700",
              }}
            >
              Accepter
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View
      style={{
        position: "absolute",
        right: 20,
        bottom: 20,
        zIndex: 999,
      }}
    >
      {isPanelOpen ? (
        <View
          className="shadow-lg"
          style={{
            width: 320,
            backgroundColor:
              "#ffffff",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#e5e5e5",
            padding: 16,
            marginBottom: 10,
          }}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 15,
              fontWeight: "700",
            }}
          >
            Préférences statistiques
          </Text>

          <Text
            style={{
              color: "#525252",
              marginTop: 8,
              lineHeight: 20,
            }}
          >
            Tu peux modifier ton choix
            à tout moment.
          </Text>

          <View className="mt-4 flex-row gap-3">
            <TouchableOpacity
              className="flex-1 items-center rounded-xl border border-neutral-300 px-3 py-3"
              onPress={() =>
                applyConsent("denied")
              }
            >
              <Text
                style={{
                  color: "#111111",
                  fontWeight: "700",
                }}
              >
                Refuser
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-1 items-center rounded-xl bg-creno-lime px-3 py-3"
              onPress={() =>
                applyConsent("granted")
              }
            >
              <Text
                style={{
                  color: "#111111",
                  fontWeight: "700",
                }}
              >
                Accepter
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <TouchableOpacity
        className="rounded-full border border-neutral-300 bg-white px-4 py-3"
        onPress={() =>
          setIsPanelOpen((value) => !value)
        }
      >
        <Text
          style={{
            color: "#111111",
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          Statistiques
        </Text>
      </TouchableOpacity>
    </View>
  );
}

