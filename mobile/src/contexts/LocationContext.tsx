import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  acquireUserLocation,
  openLocationSettings,
} from "../services/location";
import type {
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
  manualCity: string | null;
  errorMessage: string | null;
  isLoading: boolean;
  retry: () => Promise<void>;
  openSettings: () => Promise<void>;
  setManualCity: (city: string) => void;
  clearManualCity: () => void;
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
      manualCity: null,
      errorMessage: null,
    });

  const inFlightRef = useRef(false);

  const acquire = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;

    setState((previous) => ({
      ...previous,
      status: "loading",
      errorMessage: null,
    }));

    try {
      const result = await acquireUserLocation({
        onLastKnown: (coordinates) => {
          setState((previous) => ({
            ...previous,
            coordinates,
            source: "lastKnown",
          }));
        },
      });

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
      inFlightRef.current = false;
    }
  }, []);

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

  return (
    <LocationContext.Provider
      value={{
        status: state.status,
        permissionStatus: state.permissionStatus,
        canAskAgain: state.canAskAgain,
        coordinates: state.coordinates,
        source: state.source,
        manualCity: state.manualCity,
        errorMessage: state.errorMessage,
        isLoading: state.status === "loading",
        retry,
        openSettings,
        setManualCity,
        clearManualCity,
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
