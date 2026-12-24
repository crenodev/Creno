import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CourseCard } from "../components/CourseCard";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../services/api";
import type {
  CoursesResponse,
  PublicCourse,
} from "../types/course";
import { eurosToCents } from "../utils/courseForm";

type CourseSort = "date_asc" | "price_asc" | "price_desc";

type CourseFilters = {
  discipline: string;
  city: string;
  minPrice: string;
  maxPrice: string;
  dateFrom: string;
  dateTo: string;
};

const EMPTY_FILTERS: CourseFilters = {
  discipline: "",
  city: "",
  minPrice: "",
  maxPrice: "",
  dateFrom: "",
  dateTo: "",
};

const SORT_OPTIONS: { value: CourseSort; label: string }[] = [
  { value: "date_asc", label: "Bientôt" },
  { value: "price_asc", label: "Prix ↑" },
  { value: "price_desc", label: "Prix ↓" },
];

function parseDateBoundary(
  value: string,
  endOfDay: boolean,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const date = new Date(
    `${trimmed}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`,
  );

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState<CourseSort>("date_asc");

  const [showFilters, setShowFilters] = useState(false);
  const [draftFilters, setDraftFilters] =
    useState<CourseFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<CourseFilters>(EMPTY_FILTERS);
  const [filterError, setFilterError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [searchInput]);

  const activeFilterCount = useMemo(() => {
    return Object.values(appliedFilters).filter(
      (value) => value.trim() !== "",
    ).length;
  }, [appliedFilters]);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();

    if (debouncedQuery) {
      params.set("q", debouncedQuery);
    }

    if (appliedFilters.discipline.trim()) {
      params.set("discipline", appliedFilters.discipline.trim());
    }

    if (appliedFilters.city.trim()) {
      params.set("city", appliedFilters.city.trim());
    }

    if (appliedFilters.minPrice.trim()) {
      const minCents = eurosToCents(appliedFilters.minPrice);
      if (minCents !== null) {
        params.set("minPriceCents", String(minCents));
      }
    }

    if (appliedFilters.maxPrice.trim()) {
      const maxCents = eurosToCents(appliedFilters.maxPrice);
      if (maxCents !== null) {
        params.set("maxPriceCents", String(maxCents));
      }
    }

    const fromIso = parseDateBoundary(appliedFilters.dateFrom, false);
    if (fromIso) {
      params.set("dateFrom", fromIso);
    }

    const toIso = parseDateBoundary(appliedFilters.dateTo, true);
    if (toIso) {
      params.set("dateTo", toIso);
    }

    if (sort !== "date_asc") {
      params.set("sort", sort);
    }

    const query = params.toString();
    return query ? `?${query}` : "";
  }, [debouncedQuery, appliedFilters, sort]);

  const loadCourses = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError(null);

        const data = await apiFetch<CoursesResponse>(
          `/courses${buildQueryString()}`,
        );

        setCourses(data.courses);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les cours.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildQueryString],
  );

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  function handleApplyFilters() {
    const minCents = draftFilters.minPrice.trim()
      ? eurosToCents(draftFilters.minPrice)
      : null;
    const maxCents = draftFilters.maxPrice.trim()
      ? eurosToCents(draftFilters.maxPrice)
      : null;

    if (draftFilters.minPrice.trim() && minCents === null) {
      setFilterError("Prix minimum invalide.");
      return;
    }

    if (draftFilters.maxPrice.trim() && maxCents === null) {
      setFilterError("Prix maximum invalide.");
      return;
    }

    if (
      minCents !== null &&
      maxCents !== null &&
      minCents > maxCents
    ) {
      setFilterError(
        "Le prix minimum ne peut pas dépasser le prix maximum.",
      );
      return;
    }

    const fromIso = draftFilters.dateFrom.trim()
      ? parseDateBoundary(draftFilters.dateFrom, false)
      : null;
    const toIso = draftFilters.dateTo.trim()
      ? parseDateBoundary(draftFilters.dateTo, true)
      : null;

    if (draftFilters.dateFrom.trim() && !fromIso) {
      setFilterError("Date de début invalide (format AAAA-MM-JJ).");
      return;
    }

    if (draftFilters.dateTo.trim() && !toIso) {
      setFilterError("Date de fin invalide (format AAAA-MM-JJ).");
      return;
    }

    if (
      fromIso &&
      toIso &&
      new Date(fromIso).getTime() > new Date(toIso).getTime()
    ) {
      setFilterError(
        "La date de début doit être antérieure à la date de fin.",
      );
      return;
    }

    setFilterError(null);
    setAppliedFilters(draftFilters);
    setShowFilters(false);
  }

  function handleResetFilters() {
    setFilterError(null);
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setSearchInput("");
    setDebouncedQuery("");
    setSort("date_asc");
    setShowFilters(false);
  }

  const hasActiveSearchOrFilters =
    debouncedQuery !== "" ||
    activeFilterCount > 0 ||
    sort !== "date_asc";

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
      }}
    >
      <StatusBar style="dark" />

      <View className="px-6 pb-4 pt-6">
        <View className="flex-row items-center justify-between">
          <Text
            style={{
              color: "#111111",
              fontSize: 30,
              fontWeight: "800",
            }}
          >
            CRÉNO
          </Text>

          <TouchableOpacity
            className="rounded-full bg-neutral-100 px-4 py-3"
            onPress={() =>
              router.push(user ? "/account" : "/login")
            }
          >
            <Text
              style={{
                color: "#111111",
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              {user ? user.firstName : "Se connecter"}
            </Text>
          </TouchableOpacity>
        </View>

        <Text
          style={{
            color: "#111111",
            fontSize: 28,
            fontWeight: "700",
            marginTop: 24,
          }}
        >
          Cours disponibles
        </Text>

        <Text
          style={{
            color: "#737373",
            fontSize: 15,
            lineHeight: 22,
            marginTop: 6,
          }}
        >
          Réserve une place dans un studio près de chez toi.
        </Text>

        <View className="mt-5 flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center rounded-xl border border-neutral-300 bg-white px-4">
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Rechercher un cours, studio..."
              placeholderTextColor="#A3A3A3"
              returnKeyType="search"
              className="flex-1 py-3"
              style={{ color: "#111111", fontSize: 15 }}
            />

            {searchInput.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchInput("")}
                className="pl-2"
              >
                <Text
                  style={{
                    color: "#737373",
                    fontSize: 16,
                    fontWeight: "700",
                  }}
                >
                  ✕
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            className={
              showFilters || activeFilterCount > 0
                ? "rounded-xl bg-creno-lime px-4 py-3.5"
                : "rounded-xl bg-neutral-100 px-4 py-3.5"
            }
            onPress={() => setShowFilters((prev) => !prev)}
          >
            <Text
              style={{
                color: "#111111",
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Filtres
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3"
          contentContainerStyle={{ gap: 8 }}
        >
          {SORT_OPTIONS.map((option) => {
            const isSelected = sort === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                onPress={() => setSort(option.value)}
                className={
                  isSelected
                    ? "rounded-full bg-black px-4 py-2"
                    : "rounded-full bg-neutral-100 px-4 py-2"
                }
              >
                <Text
                  style={{
                    color: isSelected ? "#FFFFFF" : "#525252",
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {hasActiveSearchOrFilters ? (
            <TouchableOpacity
              onPress={handleResetFilters}
              className="rounded-full border border-neutral-300 px-4 py-2"
            >
              <Text
                style={{
                  color: "#525252",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                Réinitialiser
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>

        {showFilters ? (
          <View className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Discipline
                </Text>
                <TextInput
                  value={draftFilters.discipline}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      discipline: value,
                    }))
                  }
                  placeholder="Pilates, Yoga..."
                  placeholderTextColor="#A3A3A3"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>

              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Ville
                </Text>
                <TextInput
                  value={draftFilters.city}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      city: value,
                    }))
                  }
                  placeholder="Paris, Sgdb..."
                  placeholderTextColor="#A3A3A3"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>
            </View>

            <View className="mt-3 flex-row gap-3">
              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Prix min (€)
                </Text>
                <TextInput
                  value={draftFilters.minPrice}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      minPrice: value,
                    }))
                  }
                  placeholder="0"
                  placeholderTextColor="#A3A3A3"
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>

              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Prix max (€)
                </Text>
                <TextInput
                  value={draftFilters.maxPrice}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      maxPrice: value,
                    }))
                  }
                  placeholder="30"
                  placeholderTextColor="#A3A3A3"
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>
            </View>

            <View className="mt-3 flex-row gap-3">
              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  À partir du (AAAA-MM-JJ)
                </Text>
                <TextInput
                  value={draftFilters.dateFrom}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      dateFrom: value,
                    }))
                  }
                  placeholder="2026-10-01"
                  placeholderTextColor="#A3A3A3"
                  autoCapitalize="none"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>

              <View className="flex-1">
                <Text
                  style={{
                    color: "#525252",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Jusqu'au (AAAA-MM-JJ)
                </Text>
                <TextInput
                  value={draftFilters.dateTo}
                  onChangeText={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      dateTo: value,
                    }))
                  }
                  placeholder="2026-12-31"
                  placeholderTextColor="#A3A3A3"
                  autoCapitalize="none"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5"
                />
              </View>
            </View>

            {filterError ? (
              <Text
                style={{
                  color: "#B91C1C",
                  fontSize: 13,
                  marginTop: 10,
                }}
              >
                {filterError}
              </Text>
            ) : null}

            <View className="mt-4 flex-row gap-3">
              <TouchableOpacity
                className="flex-1 items-center rounded-xl border border-neutral-300 bg-white py-3"
                onPress={handleResetFilters}
              >
                <Text
                  style={{
                    color: "#111111",
                    fontWeight: "600",
                  }}
                >
                  Réinitialiser
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="flex-1 items-center rounded-xl bg-creno-lime py-3"
                onPress={handleApplyFilters}
              >
                <Text
                  style={{
                    color: "#111111",
                    fontWeight: "700",
                  }}
                >
                  Appliquer
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />

          <Text
            style={{
              color: "#737373",
              fontSize: 14,
              marginTop: 12,
            }}
          >
            Chargement des cours...
          </Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text
            style={{
              color: "#111111",
              fontSize: 18,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            Impossible de charger les cours
          </Text>

          <Text
            style={{
              color: "#737373",
              fontSize: 14,
              marginTop: 8,
              textAlign: "center",
            }}
          >
            {error}
          </Text>

          <TouchableOpacity
            className="mt-6 rounded-xl bg-creno-lime px-6 py-4"
            onPress={() => loadCourses()}
          >
            <Text
              style={{
                color: "#111111",
                fontWeight: "700",
              }}
            >
              Réessayer
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(course) => course.id}
          renderItem={({ item }) => <CourseCard course={item} />}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingBottom: insets.bottom + 24,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadCourses(true)}
            />
          }
          ListEmptyComponent={
            <View className="mt-16 items-center">
              <Text
                style={{
                  color: "#111111",
                  fontSize: 18,
                  fontWeight: "700",
                }}
              >
                Aucun cours trouvé
              </Text>

              <Text
                style={{
                  color: "#737373",
                  fontSize: 14,
                  marginTop: 8,
                  textAlign: "center",
                }}
              >
                {hasActiveSearchOrFilters
                  ? "Essaie de modifier ou réinitialiser tes filtres."
                  : "Les prochains créneaux apparaîtront ici."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}