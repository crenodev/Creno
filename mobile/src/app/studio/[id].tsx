import {
  router,
  useLocalSearchParams,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../contexts/AuthContext";
import { apiFetch } from "../../services/api";
import type {
  MyStudiosResponse,
  StudioGeocodingStatus,
  StudioMutationResponse,
} from "../../types/studio";

const GEOCODING_STATUS_LABELS: Record<
  StudioGeocodingStatus,
  string
> = {
  PENDING:
    "Géocodage en attente : les coordonnées seront calculées depuis l’adresse.",
  GEOCODED:
    "Coordonnées calculées automatiquement depuis l’adresse.",
  FAILED:
    "Adresse non géocodable : corrigez l’adresse ou saisissez les coordonnées manuellement.",
  MANUAL:
    "Coordonnées saisies manuellement.",
};

export default function EditStudioScreen() {
  const insets =
    useSafeAreaInsets();

  const params =
    useLocalSearchParams<{
      id: string;
    }>();

  const {
    token,
    user,
  } = useAuth();

  const [name, setName] =
    useState("");

  const [
    description,
    setDescription,
  ] = useState("");

  const [address, setAddress] =
    useState("");

  const [
    postalCode,
    setPostalCode,
  ] = useState("");

  const [city, setCity] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [latitude, setLatitude] =
    useState("");

  const [longitude, setLongitude] =
    useState("");

  const [
    originalLatitude,
    setOriginalLatitude,
  ] = useState<number | null>(null);

  const [
    originalLongitude,
    setOriginalLongitude,
  ] = useState<number | null>(null);

  const [
    geocodingStatus,
    setGeocodingStatus,
  ] = useState<StudioGeocodingStatus>(
    "PENDING",
  );

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    async function loadStudio() {
      if (
        !token ||
        user?.role !== "OWNER"
      ) {
        setError(
          "Accès réservé aux propriétaires.",
        );
        setLoading(false);
        return;
      }

      const id = params.id;

      if (typeof id !== "string") {
        setError(
          "Identifiant de studio invalide.",
        );
        setLoading(false);
        return;
      }

      try {
        const data =
          await apiFetch<MyStudiosResponse>(
            "/studios/mine",
            {
              token,
            },
          );

        const studio =
          data.studios.find(
            (item) =>
              item.id === id,
          );

        if (!studio) {
          setError(
            "Studio introuvable.",
          );
          return;
        }

        setName(studio.name);

        setDescription(
          studio.description ?? "",
        );

        setAddress(
          studio.address,
        );

        setPostalCode(
          studio.postalCode,
        );

        setCity(studio.city);

        setPhone(
          studio.phone ?? "",
        );

        setOriginalLatitude(
          studio.latitude,
        );

        setOriginalLongitude(
          studio.longitude,
        );

        setGeocodingStatus(
          studio.geocodingStatus,
        );

        // On ne préremplit que les coordonnées saisies manuellement :
        // les coordonnées géocodées ne doivent pas être renvoyées
        // comme une correction manuelle lors d'un simple enregistrement.
        if (
          studio.geocodingStatus ===
            "MANUAL" &&
          studio.latitude !== null &&
          studio.longitude !== null
        ) {
          setLatitude(
            String(studio.latitude),
          );
          setLongitude(
            String(studio.longitude),
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger le studio.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadStudio();
  }, [
    params.id,
    token,
    user?.role,
  ]);

  async function handleSave() {
    const id = params.id;

    if (
      typeof id !== "string" ||
      !token
    ) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const rawLatitude =
        latitude.trim().replace(",", ".");

      const rawLongitude =
        longitude.trim().replace(",", ".");

      const hasLatitude =
        rawLatitude !== "";

      const hasLongitude =
        rawLongitude !== "";

      if (hasLatitude !== hasLongitude) {
        throw new Error(
          "Renseignez la latitude et la longitude ensemble.",
        );
      }

      const body: Record<
        string,
        string | number
      > = {
        name: name.trim(),

        description:
          description.trim(),

        address: address.trim(),

        postalCode:
          postalCode.trim(),

        city: city.trim(),

        phone: phone.trim(),
      };

      if (hasLatitude && hasLongitude) {
        const latitudeValue =
          Number(rawLatitude);

        const longitudeValue =
          Number(rawLongitude);

        if (
          !Number.isFinite(latitudeValue) ||
          latitudeValue < -90 ||
          latitudeValue > 90
        ) {
          throw new Error(
            "La latitude doit être un nombre compris entre -90 et 90.",
          );
        }

        if (
          !Number.isFinite(longitudeValue) ||
          longitudeValue < -180 ||
          longitudeValue > 180
        ) {
          throw new Error(
            "La longitude doit être un nombre compris entre -180 et 180.",
          );
        }

        // On n'envoie les coordonnées que si elles ont été modifiées,
        // afin de ne pas transformer un géocodage automatique
        // en correction manuelle lors d'un simple enregistrement.
        if (
          latitudeValue !== originalLatitude ||
          longitudeValue !==
            originalLongitude
        ) {
          body.latitude = latitudeValue;
          body.longitude = longitudeValue;
        }
      }

      const result =
        await apiFetch<StudioMutationResponse>(
          `/studios/${id}`,
          {
            method: "PATCH",
            token,

            body: JSON.stringify(body),
          },
        );

      const savedStudio = result.studio;

      setGeocodingStatus(
        savedStudio.geocodingStatus,
      );

      setOriginalLatitude(
        savedStudio.latitude,
      );

      setOriginalLongitude(
        savedStudio.longitude,
      );

      if (
        savedStudio.geocodingStatus ===
          "MANUAL" &&
        savedStudio.latitude !== null &&
        savedStudio.longitude !== null
      ) {
        setLatitude(
          String(savedStudio.latitude),
        );
        setLongitude(
          String(savedStudio.longitude),
        );
      } else {
        setLatitude("");
        setLongitude("");
      }

      Alert.alert(
        "Studio modifié",
        "Les informations ont été enregistrées.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le studio.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator
          size="large"
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : undefined
      }
    >
      <StatusBar style="dark" />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop:
            insets.top + 20,
          paddingBottom:
            insets.bottom + 30,
          paddingHorizontal: 24,
        }}
      >
        <TouchableOpacity
          className="mb-8 self-start rounded-xl bg-neutral-100 px-4 py-3"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(
                  "/studio-dashboard",
                )
          }
        >
          <Text
            style={{
              fontWeight: "600",
            }}
          >
            ← Retour
          </Text>
        </TouchableOpacity>

        <Text
          style={{
            color: "#111111",
            fontSize: 30,
            fontWeight: "800",
          }}
        >
          Modifier le studio
        </Text>

        {error ? (
          <View className="mt-5 rounded-xl bg-neutral-100 p-4">
            <Text
              style={{
                color: "#B91C1C",
              }}
            >
              {error}
            </Text>
          </View>
        ) : null}

        <View className="mt-8">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Nom
          </Text>

          <TextInput
            value={name}
            onChangeText={setName}
            className="rounded-xl border border-neutral-300 px-4 py-4"
          />
        </View>

        <View className="mt-5">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Description
          </Text>

          <TextInput
            value={description}
            onChangeText={
              setDescription
            }
            multiline
            className="min-h-24 rounded-xl border border-neutral-300 px-4 py-4"
            textAlignVertical="top"
          />
        </View>

        <View className="mt-5">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Adresse
          </Text>

          <TextInput
            value={address}
            onChangeText={setAddress}
            className="rounded-xl border border-neutral-300 px-4 py-4"
          />
        </View>

        <View className="mt-5">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Code postal
          </Text>

          <TextInput
            value={postalCode}
            onChangeText={
              setPostalCode
            }
            className="rounded-xl border border-neutral-300 px-4 py-4"
          />
        </View>

        <View className="mt-5">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Ville
          </Text>

          <TextInput
            value={city}
            onChangeText={setCity}
            className="rounded-xl border border-neutral-300 px-4 py-4"
          />
        </View>

        <View className="mt-5">
          <Text
            style={{
              fontWeight: "600",
              marginBottom: 8,
            }}
          >
            Téléphone
          </Text>

          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            className="rounded-xl border border-neutral-300 px-4 py-4"
          />
        </View>

        <View className="mt-6 rounded-xl bg-neutral-100 p-4">
          <Text
            style={{
              fontWeight: "700",
              marginBottom: 6,
            }}
          >
            Géocodage
          </Text>

          <Text
            style={{
              color: "#404040",
              marginBottom: 8,
            }}
          >
            {GEOCODING_STATUS_LABELS[
              geocodingStatus
            ]}
          </Text>

          {originalLatitude !== null &&
          originalLongitude !== null ? (
            <Text
              style={{
                color: "#404040",
                marginBottom: 8,
              }}
            >
              Coordonnées actuelles :{" "}
              {originalLatitude.toFixed(6)},{" "}
              {originalLongitude.toFixed(6)}
            </Text>
          ) : null}

          <Text
            style={{
              fontWeight: "600",
              marginBottom: 4,
            }}
          >
            Correction manuelle (optionnel)
          </Text>

          <Text
            style={{
              color: "#525252",
              marginBottom: 10,
            }}
          >
            Renseignez la latitude et la longitude si
            l’adresse ne peut pas être géocodée.
          </Text>

          <TextInput
            value={latitude}
            onChangeText={setLatitude}
            placeholder="Latitude (ex. 45.7640)"
            keyboardType="decimal-pad"
            className="rounded-xl border border-neutral-300 bg-white px-4 py-4"
          />

          <TextInput
            value={longitude}
            onChangeText={setLongitude}
            placeholder="Longitude (ex. 4.8357)"
            keyboardType="decimal-pad"
            className="mt-3 rounded-xl border border-neutral-300 bg-white px-4 py-4"
          />
        </View>

        <TouchableOpacity
          className="mt-8 items-center rounded-xl bg-creno-lime py-4"
          disabled={saving}
          onPress={handleSave}
        >
          {saving ? (
            <ActivityIndicator />
          ) : (
            <Text
              style={{
                color: "#111111",
                fontWeight: "700",
                fontSize: 16,
              }}
            >
              Enregistrer
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}