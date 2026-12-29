export type ReverseGeocodingQuery = {
  latitude: number;
  longitude: number;
};

export type ReverseGeocodedPlace = {
  city: string | null;
  postalCode: string | null;
  district: string | null;
};

export interface GeocodingProvider {
  reverseGeocode(
    query: ReverseGeocodingQuery,
  ): Promise<ReverseGeocodedPlace | null>;
}
