import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { reverseGeocodeUserPosition } from "../services/geocoding";
import {
  acquireUserLocation,
  openLocationSettings,
} from "../services/location";
import type {
  GeocodingStatus,
  ReverseGeocodedPlace,
  UserCoordinates,
  UserLocationState,
  UserLocationStatus,
} from "../types/location";

type LocationContextValue = {
  status: UserLocationStatus;
  permissionStatus: UserLocationState["permissionStatus"];
  canAskAgain: boolean;
  coordinates: UserCoordinates | null;
  source: UserLocationState["source"];
  place: ReverseGeocodedPlace | null;
  geocodingStatus: GeocodingStatus;
  manualCity: string | null;
  errorMessage: string | null;
  isLoading: boolean;
  retry: () => Promise<void>;
  openSettings: () => Promise<void>;
  setManualCity: (city: string) => void;
  clearManualCity: () => void;
  skipLocation: () => void;
};

const LocationContext =
  createContext<LocationContextValue | undefined>(
    undefined,
  );

type LocationProviderProps = {
  children: ReactNode;
};

export function LocationProvider({
  children,
}: LocationProviderProps) {
  const [state, setState] =
    useState<UserLocationState>({
      status: "undetermined",
      permissionStatus: "undetermined",
      canAskAgain: true,
      coordinates: null,
      source: null,
      place: null,
      geocodingStatus: "idle",
      manualCity: null,
      errorMessage: null,
    });

  const inFlightRef = useRef(false);
  const pendingRestartRef = useRef(false);
  const activeAcquisitionIdRef = useRef(0);
  const acquisitionRequestIdRef = useRef(0);
  const geocodingRequestIdRef = useRef(0);

  const resolveGeographicContext = useCallback(
    async (coordinates: UserCoordinates) => {
      const requestId =
        ++geocodingRequestIdRef.current;

      setState((previous) => ({
        ...previous,
        place: null,
        geocodingStatus: "loading",
      }));

      try {
        const place =
          await reverseGeocodeUserPosition(
            coordinates,
          );

        if (
          requestId !==
          geocodingRequestIdRef.current
        ) {
          return;
        }

        setState((previous) => ({
          ...previous,
          place,
          geocodingStatus: place
            ? "success"
            : "empty",
        }));
      } catch {
        if (
          requestId !==
          geocodingRequestIdRef.current
        ) {
          return;
        }

        // Le géocodage ne doit jamais bloquer l'application.
        setState((previous) => ({
          ...previous,
          place: null,
          geocodingStatus: "error",
        }));
      }
    },
    [],
  );

  const acquire = useCallback(async () => {
    if (inFlightRef.current) {
      // Une acquisition est déjà en cours : on la relancera
      // dès qu'elle se termine.
      pendingRestartRef.current = true;
      return;
    }

    pendingRestartRef.current = false;
    inFlightRef.current = true;
    const requestId =
      ++acquisitionRequestIdRef.current;
    activeAcquisitionIdRef.current = requestId;
    geocodingRequestIdRef.current += 1;

    setState((previous) => ({
      ...previous,
      status: "loading",
      place: null,
      geocodingStatus: "idle",
      errorMessage: null,
    }));

    try {
      const result = await acquireUserLocation({
        onLastKnown: (coordinates) => {
          if (
            requestId !==
            acquisitionRequestIdRef.current
          ) {
            return;
          }

          // La dernière position connue est affichée
          // immédiatement pendant que la position fraîche
          // est recherchée.
          setState((previous) => ({
            ...previous,
            status: "success",
            permissionStatus: "granted",
            coordinates,
            source: "lastKnown",
            errorMessage: null,
          }));

          void resolveGeographicContext(coordinates);
        },
        onLatePosition: (coordinates) => {
          if (
            requestId !==
            acquisitionRequestIdRef.current
          ) {
            return;
          }

          setState((previous) => ({
            ...previous,
            status: "success",
            permissionStatus: "granted",
            coordinates,
            source: "current",
            errorMessage: null,
          }));

          void resolveGeographicContext(coordinates);
        },
      });

      if (
        requestId !==
        acquisitionRequestIdRef.current
      ) {
        return;
      }

      switch (result.kind) {
        case "success":
          setState((previous) => ({
            ...previous,
            status: "success",
            permissionStatus: "granted",
            canAskAgain: result.canAskAgain,
            coordinates: result.coordinates,
            source: result.source,
            errorMessage: null,
          }));

          // Le géocodage inversé est lancé en arrière-plan :
          // le catalogue et la position restent disponibles.
          // Pour une position connue, il a déjà été lancé
          // par onLastKnown.
          if (result.source === "current") {
            void resolveGeographicContext(
              result.coordinates,
            );
          }
          break;
        case "denied":
          setState((previous) => ({
            ...previous,
            status: "denied",
            permissionStatus: "denied",
            canAskAgain: result.canAskAgain,
            coordinates: null,
            source: null,
            errorMessage: null,
          }));
          break;
        case "unavailable":
          setState((previous) => ({
            ...previous,
            status: "unavailable",
            permissionStatus: result.permissionStatus,
            canAskAgain: result.canAskAgain,
            coordinates: null,
            source: null,
            errorMessage: null,
          }));
          break;
        case "timeout":
          setState((previous) => ({
            ...previous,
            status: "timeout",
            permissionStatus: "granted",
            canAskAgain: result.canAskAgain,
            coordinates: null,
            source: null,
            errorMessage: null,
          }));
          break;
        case "error":
          setState((previous) => ({
            ...previous,
            status: "error",
            permissionStatus: result.permissionStatus,
            canAskAgain: result.canAskAgain,
            coordinates: null,
            source: null,
            errorMessage: result.message,
          }));
          break;
      }
    } finally {
      if (
        activeAcquisitionIdRef.current ===
        requestId
      ) {
        inFlightRef.current = false;

        if (pendingRestartRef.current) {
          pendingRestartRef.current = false;
          void acquire();
        }
      }
    }
  }, [resolveGeographicContext]);

  useEffect(() => {
    acquire();
  }, [acquire]);

  const retry = useCallback(async () => {
    await acquire();
  }, [acquire]);

  const openSettings = useCallback(async () => {
    try {
      await openLocationSettings();
    } catch {
      // Les réglages système peuvent être indisponibles.
    }
  }, []);

  const setManualCity = useCallback((city: string) => {
    const trimmed = city.trim();

    if (!trimmed) {
      return;
    }

    setState((previous) => ({
      ...previous,
      manualCity: trimmed,
    }));
  }, []);

  const clearManualCity = useCallback(() => {
    setState((previous) => ({
      ...previous,
      manualCity: null,
    }));
  }, []);

  const skipLocation = useCallback(() => {
    // Invalide une acquisition ou un géocodage en cours et
    // libère immédiatement la place pour une nouvelle demande.
    acquisitionRequestIdRef.current += 1;
    activeAcquisitionIdRef.current = 0;
    inFlightRef.current = false;
    pendingRestartRef.current = false;
    geocodingRequestIdRef.current += 1;

    setState((previous) => ({
      ...previous,
      status: "skipped",
      coordinates: null,
      source: null,
      place: null,
      geocodingStatus: "idle",
      manualCity: null,
      errorMessage: null,
    }));
  }, []);

  return (
    <LocationContext.Provider
      value={{
        status: state.status,
        permissionStatus: state.permissionStatus,
        canAskAgain: state.canAskAgain,
        coordinates: state.coordinates,
        source: state.source,
        place: state.place,
        geocodingStatus: state.geocodingStatus,
        manualCity: state.manualCity,
        errorMessage: state.errorMessage,
        isLoading: state.status === "loading",
        retry,
        openSettings,
        setManualCity,
        clearManualCity,
        skipLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useUserLocation() {
  const context = useContext(LocationContext);

  if (!context) {
    throw new Error(
      "useUserLocation doit être utilisé dans LocationProvider.",
    );
  }

  return context;
}
