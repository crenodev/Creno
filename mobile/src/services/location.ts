import * as Location from "expo-location";
import { Linking, Platform } from "react-native";

import type {
  LocationPermissionStatus,
  LocationSource,
  UserCoordinates,
} from "../types/location";

export const LOCATION_TIMEOUT_MS = 8000;
export const LAST_KNOWN_MAX_AGE_MS = 5 * 60 * 1000;
export const LAST_KNOWN_REQUIRED_ACCURACY_M = 100;

const TIMEOUT = Symbol("timeout");

function toPermissionStatus(
  status: Location.PermissionStatus,
): LocationPermissionStatus {
  switch (status) {
    case Location.PermissionStatus.GRANTED:
      return "granted";
    case Location.PermissionStatus.DENIED:
      return "denied";
    default:
      return "undetermined";
  }
}

function toCoordinates(
  location: Location.LocationObject,
): UserCoordinates {
  return {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy ?? null,
  };
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T | typeof TIMEOUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<typeof TIMEOUT>((resolve) => {
    timer = setTimeout(
      () => resolve(TIMEOUT),
      timeoutMs,
    );
  });

  return Promise.race([promise, timeout]).finally(
    () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    },
  );
}

export type AcquireLocationResult =
  | {
      kind: "success";
      permissionStatus: "granted";
      canAskAgain: boolean;
      coordinates: UserCoordinates;
      source: LocationSource;
    }
  | {
      kind: "denied";
      permissionStatus: "denied";
      canAskAgain: boolean;
    }
  | {
      kind: "unavailable";
      permissionStatus: LocationPermissionStatus;
      canAskAgain: boolean;
    }
  | {
      kind: "timeout";
      permissionStatus: "granted";
      canAskAgain: boolean;
    }
  | {
      kind: "error";
      permissionStatus: LocationPermissionStatus;
      canAskAgain: boolean;
      message: string;
    };

type AcquireLocationOptions = {
  onLastKnown?: (coordinates: UserCoordinates) => void;
};

/**
 * Acquiert la position de l'utilisateur une seule fois :
 * permission au premier plan -> dernière position connue (si récente
 * et fiable) -> position fraîche avec timeout.
 *
 * La position n'est jamais persistée ni journalisée.
 */
export async function acquireUserLocation(
  options: AcquireLocationOptions = {},
): Promise<AcquireLocationResult> {
  try {
    let permission =
      await Location.getForegroundPermissionsAsync();

    let permissionStatus = toPermissionStatus(
      permission.status,
    );
    let canAskAgain = permission.canAskAgain;

    if (permissionStatus === "undetermined") {
      const servicesEnabled =
        await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        return {
          kind: "unavailable",
          permissionStatus,
          canAskAgain,
        };
      }
    }

    if (permissionStatus === "undetermined") {
      permission =
        await Location.requestForegroundPermissionsAsync();

      permissionStatus = toPermissionStatus(
        permission.status,
      );
      canAskAgain = permission.canAskAgain;
    }

    if (
      permissionStatus !== "granted" ||
      !permission.granted
    ) {
      return {
        kind: "denied",
        permissionStatus: "denied",
        canAskAgain,
      };
    }

    const servicesEnabled =
      await Location.hasServicesEnabledAsync();

    if (!servicesEnabled) {
      return {
        kind: "unavailable",
        permissionStatus: "granted",
        canAskAgain,
      };
    }

    let lastKnown: UserCoordinates | null = null;

    try {
      const lastKnownLocation =
        await Location.getLastKnownPositionAsync({
          maxAge: LAST_KNOWN_MAX_AGE_MS,
          requiredAccuracy:
            LAST_KNOWN_REQUIRED_ACCURACY_M,
        });

      if (lastKnownLocation) {
        lastKnown = toCoordinates(lastKnownLocation);
        options.onLastKnown?.(lastKnown);
      }
    } catch {
      // La dernière position connue est optionnelle.
      lastKnown = null;
    }

    try {
      const freshLocation = await withTimeout(
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        }),
        LOCATION_TIMEOUT_MS,
      );

      if (freshLocation !== TIMEOUT) {
        return {
          kind: "success",
          permissionStatus: "granted",
          canAskAgain,
          coordinates: toCoordinates(freshLocation),
          source: "current",
        };
      }
    } catch {
      if (lastKnown) {
        return {
          kind: "success",
          permissionStatus: "granted",
          canAskAgain,
          coordinates: lastKnown,
          source: "lastKnown",
        };
      }

      return {
        kind: "error",
        permissionStatus: "granted",
        canAskAgain,
        message:
          "Impossible d’obtenir votre position pour le moment.",
      };
    }

    if (lastKnown) {
      return {
        kind: "success",
        permissionStatus: "granted",
        canAskAgain,
        coordinates: lastKnown,
        source: "lastKnown",
      };
    }

    return {
      kind: "timeout",
      permissionStatus: "granted",
      canAskAgain,
    };
  } catch {
    let permissionStatus: LocationPermissionStatus =
      "undetermined";
    let canAskAgain = true;

    try {
      const permission =
        await Location.getForegroundPermissionsAsync();

      permissionStatus = toPermissionStatus(
        permission.status,
      );
      canAskAgain = permission.canAskAgain;
    } catch {
      // On conserve les valeurs par défaut.
    }

    return {
      kind: "error",
      permissionStatus,
      canAskAgain,
      message:
        "Impossible d’obtenir votre position pour le moment.",
    };
  }
}

export async function openLocationSettings(): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  await Linking.openSettings();
}
