import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useState, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { FieldCard } from "@/components/FieldCard";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

interface Field {
  id: number;
  name: string;
  location: string;
  pricePerHour: number;
  images: string[];
  description?: string | null;
  availableFrom: number;
  availableTo: number;
  isActive: boolean;
  latitude: number;
  longitude: number;
}

const LOCATIONS = ["All", "Riyadh", "Jeddah", "Dammam", "Mecca"];
const PRICE_RANGES = [
  { label: "Any", min: 0, max: 99999 },
  { label: "$0–$100", min: 0, max: 100 },
  { label: "$100–$150", min: 100, max: 150 },
  { label: "$150+", min: 150, max: 99999 },
];

export default function FieldsScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [selectedPriceIdx, setSelectedPriceIdx] = useState(0);

  const { data: fields = [], isLoading, refetch, isRefetching } = useQuery<Field[]>({
    queryKey: ["fields"],
    queryFn: async () => {
      const resp = await fetch(`${API_BASE}/api/fields`);
      if (!resp.ok) throw new Error("Failed to fetch fields");
      return resp.json();
    },
  });

  const filtered = useMemo(() => {
    const range = PRICE_RANGES[selectedPriceIdx];
    return fields.filter((f) => {
      const matchesSearch =
        !search ||
        f.name.toLowerCase().includes(search.toLowerCase()) ||
        f.location.toLowerCase().includes(search.toLowerCase());
      const matchesLocation =
        selectedLocation === "All" ||
        f.location.toLowerCase().includes(selectedLocation.toLowerCase());
      const matchesPrice = f.pricePerHour >= range.min && f.pricePerHour <= range.max;
      return matchesSearch && matchesLocation && matchesPrice;
    });
  }, [fields, search, selectedLocation, selectedPriceIdx]);

  const webTop = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12 + webTop,
            backgroundColor: C.background,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <MaterialCommunityIcons name="soccer-field" size={28} color={C.primary} />
          <View>
            <Text style={[styles.title, { color: C.text }]}>Football Fields</Text>
            <Text style={[styles.subtitle, { color: C.textSecondary }]}>
              {filtered.length} field{filtered.length !== 1 ? "s" : ""} available
            </Text>
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchRow, { backgroundColor: C.surfaceSecondary }]}>
          <Ionicons name="search-outline" size={18} color={C.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: C.text }]}
            placeholder="Search fields or location..."
            placeholderTextColor={C.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={C.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {LOCATIONS.map((loc) => (
            <Pressable
              key={loc}
              style={[
                styles.filterChip,
                selectedLocation === loc && { backgroundColor: C.primary },
                selectedLocation !== loc && { backgroundColor: C.surfaceSecondary },
              ]}
              onPress={() => setSelectedLocation(loc)}
            >
              <Ionicons
                name="location-outline"
                size={12}
                color={selectedLocation === loc ? "#fff" : C.textSecondary}
              />
              <Text
                style={[
                  styles.filterText,
                  { color: selectedLocation === loc ? "#fff" : C.textSecondary },
                ]}
              >
                {loc}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {PRICE_RANGES.map((pr, idx) => (
            <Pressable
              key={idx}
              style={[
                styles.filterChip,
                selectedPriceIdx === idx && { backgroundColor: C.accent },
                selectedPriceIdx !== idx && { backgroundColor: C.surfaceSecondary },
              ]}
              onPress={() => setSelectedPriceIdx(idx)}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: selectedPriceIdx === idx ? "#fff" : C.textSecondary },
                ]}
              >
                {pr.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Fields List */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={[styles.loadingText, { color: C.textSecondary }]}>Loading fields...</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centered}>
          <MaterialCommunityIcons name="soccer-field" size={56} color={C.border} />
          <Text style={[styles.emptyTitle, { color: C.text }]}>No fields found</Text>
          <Text style={[styles.emptySubtitle, { color: C.textSecondary }]}>
            Try adjusting your filters
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <FieldCard field={item} />}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 100 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={C.primary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  filtersSection: {
    gap: 8,
    paddingBottom: 8,
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 4,
  },
  filterText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 80,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  list: {
    paddingTop: 4,
  },
});
