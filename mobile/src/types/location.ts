export type UserCoordinates = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};

export type LocationPermissionStatus =
  | "undetermined"
  | "granted"
  | "denied";

export type UserLocationStatus =
  | "undetermined"
  | "granted"
  | "denied"
  | "unavailable"
  | "loading"
  | "success"
  | "timeout"
  | "error";

export type LocationSource = "current" | "lastKnown";

export type UserLocationState = {
  status: UserLocationStatus;
  permissionStatus: LocationPermissionStatus;
  canAskAgain: boolean;
  coordinates: UserCoordinates | null;
  source: LocationSource | null;
  manualCity: string | null;
  errorMessage: string | null;
};
