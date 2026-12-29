export type ReverseGeocodingQuery = {
  latitude: number;
  longitude: number;
};

export type ReverseGeocodedPlace = {
  city: string | null;
  postalCode: string | null;
  district: string | null;
};

export type ForwardGeocodingQuery = {
  address: string;
  postalCode: string;
  city: string;
};

export type GeocodedLocation = {
  latitude: number;
  longitude: number;
};

export interface GeocodingProvider {
  reverseGeocode(
    query: ReverseGeocodingQuery,
  ): Promise<ReverseGeocodedPlace | null>;

  geocodeAddress(
    query: ForwardGeocodingQuery,
  ): Promise<GeocodedLocation | null>;
}
