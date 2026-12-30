export type UserCoordinates = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};

export type GeocodedLocation = {
  latitude: number;
  longitude: number;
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
  | "error"
  | "skipped";

export type LocationSource = "current" | "lastKnown";

export type ReverseGeocodedPlace = {
  city: string | null;
  postalCode: string | null;
  district: string | null;
};

export type GeocodingStatus =
  | "idle"
  | "loading"
  | "success"
  | "empty"
  | "error";

export type ManualCityStatus =
  | "idle"
  | "loading"
  | "success"
  | "error";

export type UserLocationState = {
  status: UserLocationStatus;
  permissionStatus: LocationPermissionStatus;
  canAskAgain: boolean;
  coordinates: UserCoordinates | null;
  source: LocationSource | null;
  place: ReverseGeocodedPlace | null;
  geocodingStatus: GeocodingStatus;
  manualCity: string | null;
  manualCityCoordinates: UserCoordinates | null;
  manualCityStatus: ManualCityStatus;
  manualCityError: string | null;
  errorMessage: string | null;
};
