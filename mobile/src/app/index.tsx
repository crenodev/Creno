import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CourseCard } from "../components/CourseCard";
import { RangeSlider } from "../components/RangeSlider";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../services/api";
import type {
  CoursesMeta,
  CoursesResponse,
  PublicCourse,
} from "../types/course";
import {
  COURSE_DISCIPLINES,
  type CourseDiscipline,
} from "../types/studio";

type CourseSort = "date_asc" | "price_asc" | "price_desc";

type AppliedFilters = {
  disciplines: CourseDiscipline[];
  minPriceCents: number | null;
  maxPriceCents: number | null;
  minTimeMinutes: number | null;
  maxTimeMinutes: number | null;
  dateFrom: string | null;
  dateTo: string | null;
};

const EMPTY_FILTERS: AppliedFilters = {
  disciplines: [],
  minPriceCents: null,
  maxPriceCents: null,
  minTimeMinutes: null,
  maxTimeMinutes: null,
  dateFrom: null,
  dateTo: null,
};

const SORT_OPTIONS: { value: CourseSort; label: string }[] = [
  { value: "date_asc", label: "Bientôt" },
  { value: "price_asc", label: "Prix ↑" },
  { value: "price_desc", label: "Prix ↓" },
];

function formatEuro(cents: number): string {
  const euros = cents / 100;
  return Number.isInteger(euros)
    ? `${euros} €`
    : `${euros.toFixed(2).replace(".", ",")} €`;
}

function formatRemainingTime(minutes: number): string {
  if (minutes <= 0) {
    return "Maintenant";
  }

  if (minutes < 60) {
    return `Dans ${minutes} min`;
  }

  const totalHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (totalHours < 24) {
    return remainingMinutes > 0
      ? `Dans ${totalHours}h${String(remainingMinutes).padStart(2, "0")}`
      : `Dans ${totalHours}h`;
  }

  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;

  return remainingHours > 0
    ? `Dans ${days} j ${remainingHours}h`
    : `Dans ${days} j`;
}

function getTimeStep(spanMinutes: number): number {
  if (spanMinutes <= 180) {
    return 5;
  }

  if (spanMinutes <= 1440) {
    return 15;
  }

  if (spanMinutes <= 10080) {
    return 60;
  }

  return 360;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [meta, setMeta] = useState<CoursesMeta | null>(null);
  const [metaRefTime, setMetaRefTime] = useState(() => Date.now());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState<CourseSort>("date_asc");

  const [showFilters, setShowFilters] = useState(false);
  const [modalScrollEnabled, setModalScrollEnabled] = useState(true);

  const [appliedFilters, setAppliedFilters] =
    useState<AppliedFilters>(EMPTY_FILTERS);

  const [draftDisciplines, setDraftDisciplines] = useState<
    CourseDiscipline[]
  >([]);
  const [draftPriceRange, setDraftPriceRange] = useState<
    [number, number] | null
  >(null);
  const [draftTimeRange, setDraftTimeRange] = useState<
    [number, number] | null
  >(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [searchInput]);

  const priceBounds = useMemo(() => {
    if (
      !meta ||
      meta.minPriceCents === null ||
      meta.maxPriceCents === null
    ) {
      return null;
    }

    return {
      min: Math.floor(meta.minPriceCents / 100) * 100,
      max: Math.ceil(meta.maxPriceCents / 100) * 100,
    };
  }, [meta]);

  const timeBounds = useMemo(() => {
    if (!meta || !meta.minStartAt || !meta.maxStartAt) {
      return null;
    }

    const minDiff = Math.max(
      0,
      Math.floor(
        (new Date(meta.minStartAt).getTime() - metaRefTime) / 60000,
      ),
    );
    const maxDiff = Math.max(
      minDiff,
      Math.ceil(
        (new Date(meta.maxStartAt).getTime() - metaRefTime) / 60000,
      ),
    );

    return {
      min: minDiff,
      max: maxDiff,
      step: getTimeStep(maxDiff - minDiff),
    };
  }, [meta, metaRefTime]);

  const activeFilterCount = useMemo(() => {
    let count = appliedFilters.disciplines.length;

    if (
      appliedFilters.minPriceCents !== null ||
      appliedFilters.maxPriceCents !== null
    ) {
      count += 1;
    }

    if (
      appliedFilters.dateFrom !== null ||
      appliedFilters.dateTo !== null
    ) {
      count += 1;
    }

    return count;
  }, [appliedFilters]);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();

    if (debouncedQuery) {
      params.set("q", debouncedQuery);
    }

    if (appliedFilters.disciplines.length > 0) {
      params.set(
        "disciplines",
        appliedFilters.disciplines.join(","),
      );
    }

    if (appliedFilters.minPriceCents !== null) {
      params.set(
        "minPriceCents",
        String(appliedFilters.minPriceCents),
      );
    }

    if (appliedFilters.maxPriceCents !== null) {
      params.set(
        "maxPriceCents",
        String(appliedFilters.maxPriceCents),
      );
    }

    if (appliedFilters.dateFrom) {
      params.set("dateFrom", appliedFilters.dateFrom);
    }

    if (appliedFilters.dateTo) {
      params.set("dateTo", appliedFilters.dateTo);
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

        if (data.meta) {
          setMeta(data.meta);
          setMetaRefTime(Date.now());
        }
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

  function openFiltersModal() {
    setDraftDisciplines(appliedFilters.disciplines);

    if (priceBounds) {
      const low =
        appliedFilters.minPriceCents !== null
          ? Math.max(
              priceBounds.min,
              Math.min(appliedFilters.minPriceCents, priceBounds.max),
            )
          : priceBounds.min;
      const high =
        appliedFilters.maxPriceCents !== null
          ? Math.max(
              low,
              Math.min(appliedFilters.maxPriceCents, priceBounds.max),
            )
          : priceBounds.max;
      setDraftPriceRange([low, high]);
    } else {
      setDraftPriceRange(null);
    }

    if (timeBounds) {
      const low =
        appliedFilters.minTimeMinutes !== null
          ? Math.max(
              timeBounds.min,
              Math.min(appliedFilters.minTimeMinutes, timeBounds.max),
            )
          : timeBounds.min;
      const high =
        appliedFilters.maxTimeMinutes !== null
          ? Math.max(
              low,
              Math.min(appliedFilters.maxTimeMinutes, timeBounds.max),
            )
          : timeBounds.max;
      setDraftTimeRange([low, high]);
    } else {
      setDraftTimeRange(null);
    }

    setShowFilters(true);
  }

  function toggleDraftDiscipline(item: CourseDiscipline) {
    setDraftDisciplines((prev) =>
      prev.includes(item)
        ? prev.filter((value) => value !== item)
        : [...prev, item],
    );
  }

  function handleApplyFilters() {
    let minPriceCents: number | null = null;
    let maxPriceCents: number | null = null;

    if (priceBounds && draftPriceRange) {
      const [low, high] = draftPriceRange;
      if (low > priceBounds.min || high < priceBounds.max) {
        minPriceCents = low;
        maxPriceCents = high;
      }
    }

    let minTimeMinutes: number | null = null;
    let maxTimeMinutes: number | null = null;
    let dateFrom: string | null = null;
    let dateTo: string | null = null;

    if (timeBounds && draftTimeRange) {
      const [low, high] = draftTimeRange;
      if (low > timeBounds.min || high < timeBounds.max) {
        minTimeMinutes = low;
        maxTimeMinutes = high;
        dateFrom = new Date(
          metaRefTime + low * 60000,
        ).toISOString();
        dateTo = new Date(
          metaRefTime + high * 60000,
        ).toISOString();
      }
    }

    setAppliedFilters({
      disciplines: draftDisciplines,
      minPriceCents,
      maxPriceCents,
      minTimeMinutes,
      maxTimeMinutes,
      dateFrom,
      dateTo,
    });
    setShowFilters(false);
  }

  function handleResetFilters() {
    setDraftDisciplines([]);
    setDraftPriceRange(
      priceBounds ? [priceBounds.min, priceBounds.max] : null,
    );
    setDraftTimeRange(
      timeBounds ? [timeBounds.min, timeBounds.max] : null,
    );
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
              activeFilterCount > 0
                ? "rounded-xl bg-creno-lime px-4 py-3.5"
                : "rounded-xl bg-neutral-100 px-4 py-3.5"
            }
            onPress={openFiltersModal}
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

      <Modal
        visible={showFilters}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilters(false)}
      >
        <View
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }}
        >
          <View
            className="max-h-[85%] rounded-t-3xl bg-white px-6 pt-6"
            style={{ paddingBottom: insets.bottom + 20 }}
          >
            <View className="flex-row items-center justify-between pb-4">
              <Text
                style={{
                  color: "#111111",
                  fontSize: 22,
                  fontWeight: "800",
                }}
              >
                Filtres
              </Text>

              <TouchableOpacity
                onPress={() => setShowFilters(false)}
                className="rounded-full bg-neutral-100 px-3.5 py-2"
              >
                <Text
                  style={{
                    color: "#111111",
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                >
                  Fermer
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              scrollEnabled={modalScrollEnabled}
              showsVerticalScrollIndicator={false}
            >
              {/* Filtre Prix */}
              <View className="mt-2 border-b border-neutral-200 pb-5">
                <View className="flex-row items-center justify-between">
                  <Text
                    style={{
                      color: "#111111",
                      fontSize: 16,
                      fontWeight: "700",
                    }}
                  >
                    Prix
                  </Text>

                  {priceBounds && draftPriceRange ? (
                    <Text
                      style={{
                        color: "#525252",
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                    >
                      {formatEuro(draftPriceRange[0])} –{" "}
                      {formatEuro(draftPriceRange[1])}
                    </Text>
                  ) : null}
                </View>

                {priceBounds && draftPriceRange ? (
                  <View className="mt-2">
                    <RangeSlider
                      min={priceBounds.min}
                      max={priceBounds.max}
                      low={draftPriceRange[0]}
                      high={draftPriceRange[1]}
                      step={100}
                      onValueChange={(low, high) =>
                        setDraftPriceRange([low, high])
                      }
                      onSlidingStart={() =>
                        setModalScrollEnabled(false)
                      }
                      onSlidingEnd={() =>
                        setModalScrollEnabled(true)
                      }
                    />

                    <View className="flex-row justify-between">
                      <Text
                        style={{ color: "#737373", fontSize: 12 }}
                      >
                        Min : {formatEuro(priceBounds.min)}
                      </Text>
                      <Text
                        style={{ color: "#737373", fontSize: 12 }}
                      >
                        Max : {formatEuro(priceBounds.max)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text
                    style={{
                      color: "#737373",
                      fontSize: 13,
                      marginTop: 8,
                    }}
                  >
                    Aucun cours disponible pour définir une
                    fourchette de prix.
                  </Text>
                )}
              </View>

              {/* Filtre Temps restant */}
              <View className="mt-5 border-b border-neutral-200 pb-5">
                <View className="flex-row items-center justify-between">
                  <Text
                    style={{
                      color: "#111111",
                      fontSize: 16,
                      fontWeight: "700",
                    }}
                  >
                    Temps avant le cours
                  </Text>

                  {timeBounds && draftTimeRange ? (
                    <Text
                      style={{
                        color: "#525252",
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                    >
                      {formatRemainingTime(draftTimeRange[0])} –{" "}
                      {formatRemainingTime(draftTimeRange[1])}
                    </Text>
                  ) : null}
                </View>

                {timeBounds && draftTimeRange ? (
                  <View className="mt-2">
                    <RangeSlider
                      min={timeBounds.min}
                      max={timeBounds.max}
                      low={draftTimeRange[0]}
                      high={draftTimeRange[1]}
                      step={timeBounds.step}
                      onValueChange={(low, high) =>
                        setDraftTimeRange([low, high])
                      }
                      onSlidingStart={() =>
                        setModalScrollEnabled(false)
                      }
                      onSlidingEnd={() =>
                        setModalScrollEnabled(true)
                      }
                    />

                    <View className="flex-row justify-between">
                      <Text
                        style={{ color: "#737373", fontSize: 12 }}
                      >
                        {formatRemainingTime(timeBounds.min)}
                      </Text>
                      <Text
                        style={{ color: "#737373", fontSize: 12 }}
                      >
                        {formatRemainingTime(timeBounds.max)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text
                    style={{
                      color: "#737373",
                      fontSize: 13,
                      marginTop: 8,
                    }}
                  >
                    Aucun créneau à venir pour définir une
                    fourchette de temps.
                  </Text>
                )}
              </View>

              {/* Filtre Disciplines */}
              <View className="mt-5 pb-4">
                <Text
                  style={{
                    color: "#111111",
                    fontSize: 16,
                    fontWeight: "700",
                    marginBottom: 12,
                  }}
                >
                  Disciplines
                </Text>

                <View className="gap-2">
                  {COURSE_DISCIPLINES.map((item) => {
                    const isSelected =
                      draftDisciplines.includes(item);

                    return (
                      <TouchableOpacity
                        key={item}
                        onPress={() => toggleDraftDiscipline(item)}
                        className={
                          isSelected
                            ? "flex-row items-center rounded-xl border border-black bg-neutral-100 px-4 py-3.5"
                            : "flex-row items-center rounded-xl border border-neutral-300 bg-white px-4 py-3.5"
                        }
                      >
                        <View
                          className={
                            isSelected
                              ? "mr-3 h-5 w-5 items-center justify-center rounded border border-black bg-creno-lime"
                              : "mr-3 h-5 w-5 rounded border border-neutral-400 bg-white"
                          }
                        >
                          {isSelected ? (
                            <Text
                              style={{
                                color: "#111111",
                                fontSize: 12,
                                fontWeight: "800",
                              }}
                            >
                              ✓
                            </Text>
                          ) : null}
                        </View>

                        <Text
                          style={{
                            color: "#111111",
                            fontSize: 15,
                            fontWeight: isSelected ? "700" : "500",
                          }}
                        >
                          {item}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            <View className="mt-4 flex-row gap-3 border-t border-neutral-200 pt-4">
              <TouchableOpacity
                className="flex-1 items-center rounded-xl border border-neutral-300 bg-white py-3.5"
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
                className="flex-1 items-center rounded-xl bg-creno-lime py-3.5"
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
        </View>
      </Modal>
    </View>
  );
}