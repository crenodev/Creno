import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useUserLocation } from "../contexts/LocationContext";
import { getLocationTimeoutMs } from "../services/location";
import type {
  GeocodingStatus,
  ManualCityStatus,
  ReverseGeocodedPlace,
  UserLocationStatus,
} from "../types/location";

export function LocationBanner() {
  const {
    status,
    place,
    geocodingStatus,
    manualCity,
    manualCityStatus,
    manualCityError,
    errorMessage,
    retry,
    openSettings,
    setManualCity,
    clearManualCity,
    skipLocation,
  } = useUserLocation();

  const [showCityForm, setShowCityForm] =
    useState(false);
  const [cityInput, setCityInput] = useState("");

  if (status === "undetermined") {
    return null;
  }

  function submitCity() {
    const trimmed = cityInput.trim();

    if (!trimmed) {
      return;
    }

    setManualCity(trimmed);
    setCityInput("");
    setShowCityForm(false);
  }

  function toggleCityForm() {
    setShowCityForm((previous) => !previous);
  }

  function removeManualCity() {
    clearManualCity();
    setShowCityForm(false);
  }

  if (status === "skipped") {
    return (
      <View className="mx-6 mb-4 flex-row items-center justify-between rounded-2xl bg-neutral-100 px-4 py-3">
        <View className="flex-1 pr-3">
          <Text
            style={{
              color: "#111111",
              fontSize: 15,
              fontWeight: "700",
            }}
          >
            Tous les cours
          </Text>

          <Text
            style={{
              color: "#737373",
              fontSize: 12,
              marginTop: 2,
            }}
          >
            Votre position n’est pas utilisée.
          </Text>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Utiliser ma position"
          className="rounded-full bg-white px-3 py-2"
          onPress={() => retry()}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 13,
              fontWeight: "700",
            }}
          >
            Utiliser ma position
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isCityLookupLoading =
    status !== "loading" &&
    manualCityStatus === "loading";

  if (status === "loading" || isCityLookupLoading) {
    return (
      <View className="mx-6 mb-4 flex-row items-center justify-between rounded-2xl bg-neutral-100 px-4 py-3">
        <View className="flex-1 flex-row items-center pr-3">
          <ActivityIndicator
            size="small"
            color="#111111"
          />

          <Text
            style={{
              color: "#525252",
              fontSize: 14,
              marginLeft: 10,
            }}
          >
            {isCityLookupLoading
              ? `Recherche de la ville « ${manualCity} »…`
              : "Recherche de votre position…"}
          </Text>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Afficher tous les cours sans localisation"
          onPress={() => skipLocation()}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 13,
              fontWeight: "700",
              textDecorationLine: "underline",
            }}
          >
            Tous les cours
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (status === "success") {
    const successCopy = getSuccessCopy(
      manualCity,
      manualCityStatus,
      manualCityError,
      place,
      geocodingStatus,
    );

    return (
      <View className="mx-6 mb-4 rounded-2xl bg-neutral-100 px-4 py-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text
              style={{
                color: "#111111",
                fontSize: 15,
                fontWeight: "700",
              }}
            >
              {successCopy.title}
            </Text>

            <Text
              style={{
                color: "#737373",
                fontSize: 12,
                marginTop: 2,
              }}
            >
              {successCopy.description}
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Choisir une ville manuellement"
            className="rounded-full bg-white px-3 py-2"
            onPress={toggleCityForm}
          >
            <Text
              style={{
                color: "#111111",
                fontSize: 13,
                fontWeight: "700",
              }}
            >
              {manualCity ? "Modifier" : "Choisir une ville"}
            </Text>
          </TouchableOpacity>
        </View>

        {showCityForm ? (
          <ManualCityForm
            value={cityInput}
            onChangeText={setCityInput}
            onSubmit={submitCity}
          />
        ) : null}

        {!showCityForm ? (
          <View className="mt-2 flex-row flex-wrap items-center">
            {manualCity ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Retirer la ville manuelle"
                onPress={removeManualCity}
              >
                <Text
                  style={{
                    color: "#737373",
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  Retirer la ville
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Afficher tous les cours sans localisation"
              className={
                manualCity ? "ml-4" : ""
              }
              onPress={() => skipLocation()}
            >
              <Text
                style={{
                  color: "#737373",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                Afficher tous les cours
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  }

  const failureCopy = getFailureCopy(
    status,
    errorMessage,
  );

  const manualCityFailed =
    manualCity !== null &&
    manualCityStatus === "error";

  return (
    <View className="mx-6 mb-4 rounded-2xl bg-neutral-100 px-4 py-4">
      <Text
        style={{
          color: "#111111",
          fontSize: 15,
          fontWeight: "700",
        }}
      >
        {manualCity
          ? manualCityFailed
            ? "Ville introuvable"
            : `Autour de ${manualCity}`
          : failureCopy.title}
      </Text>

      <Text
        style={{
          color: "#737373",
          fontSize: 13,
          lineHeight: 19,
          marginTop: 4,
        }}
      >
        {manualCity
          ? manualCityFailed
            ? manualCityError ??
              `Aucune ville trouvée pour « ${manualCity} ».`
            : "Ville de repli utilisée pour cette session. Vous pouvez aussi réessayer la localisation."
          : failureCopy.description}
      </Text>

      <View className="mt-3 flex-row flex-wrap items-center">
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Réessayer de me localiser"
          className="mr-2 mt-2 rounded-xl bg-creno-lime px-4 py-2.5"
          onPress={() => retry()}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            Réessayer
          </Text>
        </TouchableOpacity>

        {Platform.OS !== "web" ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Ouvrir les réglages système"
            className="mr-2 mt-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5"
            onPress={() => openSettings()}
          >
            <Text
              style={{
                color: "#111111",
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Réglages
            </Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Afficher tous les cours sans localisation"
          className="mt-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5"
          onPress={() => skipLocation()}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            Tous les cours
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={
            manualCity
              ? "Modifier la ville"
              : "Saisir une ville manuellement"
          }
          className="mt-2 self-start py-2"
          onPress={toggleCityForm}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: 14,
              fontWeight: "700",
              textDecorationLine: "underline",
            }}
          >
            {manualCity
              ? "Modifier la ville"
              : showCityForm
                ? "Masquer la saisie"
                : "Saisir une ville"}
          </Text>
        </TouchableOpacity>

        {manualCity ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Retirer la ville manuelle"
            className="ml-3 mt-2 self-start py-2"
            onPress={removeManualCity}
          >
            <Text
              style={{
                color: "#737373",
                fontSize: 14,
                fontWeight: "600",
              }}
            >
              Retirer
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {showCityForm ? (
        <ManualCityForm
          value={cityInput}
          onChangeText={setCityInput}
          onSubmit={submitCity}
        />
      ) : null}
    </View>
  );
}

type ManualCityFormProps = {
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
};

function ManualCityForm({
  value,
  onChangeText,
  onSubmit,
}: ManualCityFormProps) {
  const canSubmit = value.trim().length > 0;

  return (
    <View className="mt-3">
      <TextInput
        accessibilityLabel="Ville"
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder="Saisir une ville (ex. Lyon)"
        placeholderTextColor="#9CA3AF"
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        style={{
          backgroundColor: "#FFFFFF",
          borderColor: "#E5E5E5",
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 10,
          fontSize: 15,
          color: "#111111",
        }}
      />

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Valider la ville"
        className="mt-2 items-center rounded-xl bg-creno-lime px-4 py-3"
        disabled={!canSubmit}
        style={{ opacity: canSubmit ? 1 : 0.5 }}
        onPress={onSubmit}
      >
        <Text
          style={{
            color: "#111111",
            fontSize: 14,
            fontWeight: "700",
          }}
        >
          Valider
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function getSuccessCopy(
  manualCity: string | null,
  manualCityStatus: ManualCityStatus,
  manualCityError: string | null,
  place: ReverseGeocodedPlace | null,
  geocodingStatus: GeocodingStatus,
): { title: string; description: string } {
  if (manualCity) {
    if (manualCityStatus === "error") {
      return {
        title: "Ville introuvable",
        description:
          manualCityError ??
          `Aucune ville trouvée pour « ${manualCity} ».`,
      };
    }

    return {
      title: `Autour de ${manualCity}`,
      description:
        "Ville de repli, non enregistrée.",
    };
  }

  if (place) {
    const locality = place.city ?? place.district;

    if (locality) {
      const details = [
        place.city ? place.district : null,
        place.postalCode,
      ].filter(Boolean);

      return {
        title: `Autour de ${locality}`,
        description: details.length
          ? details.join(" · ")
          : "Position utilisée uniquement pendant cette session.",
      };
    }
  }

  if (geocodingStatus === "loading") {
    return {
      title: "Position détectée",
      description:
        "Identification de la ville en cours…",
    };
  }

  if (geocodingStatus === "empty") {
    return {
      title: "Position détectée",
      description:
        "Aucune ville identifiée pour cette position.",
    };
  }

  if (geocodingStatus === "error") {
    return {
      title: "Position détectée",
      description:
        "Contexte de ville momentanément indisponible.",
    };
  }

  return {
    title: "Position détectée",
    description:
      "Position utilisée uniquement pendant cette session.",
  };
}

function getFailureCopy(
  status: UserLocationStatus,
  errorMessage: string | null,
): { title: string; description: string } {
  switch (status) {
    case "denied":
      return {
        title: "Localisation désactivée",
        description:
          "Autorisez la localisation pour découvrir les cours près de vous, ou saisissez une ville manuellement. Le catalogue reste accessible dans tous les cas.",
      };
    case "unavailable":
      return {
        title: "Localisation indisponible",
        description:
          "Les services de localisation de votre appareil sont désactivés. Activez-les ou saisissez une ville manuellement.",
      };
    case "timeout":
      return {
        title: "Position non trouvée",
        description: `La recherche a dépassé ${Math.round(
          getLocationTimeoutMs() / 1000,
        )} secondes. Réessayez ou saisissez une ville manuellement.`,
      };
    default:
      return {
        title: "Localisation impossible",
        description:
          errorMessage ??
          "Impossible d’obtenir votre position pour le moment. Réessayez ou saisissez une ville manuellement.",
      };
  }
}
