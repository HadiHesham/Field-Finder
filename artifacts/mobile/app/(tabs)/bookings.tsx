import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { BookingCard } from "@/components/BookingCard";
import { useAuth } from "@/context/AuthContext";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed" | "no_show";

const TABS: { label: string; status?: BookingStatus }[] = [
  { label: "Upcoming" },
  { label: "Confirmed", status: "confirmed" },
  { label: "Completed", status: "completed" },
  { label: "Cancelled", status: "cancelled" },
  { label: "No Show", status: "no_show" },
];

export default function BookingsScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const webTop = Platform.OS === "web" ? 67 : 0;

  const { data: bookings = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["my-bookings", token],
    queryFn: async () => {
      if (!token) return [];
      const resp = await fetch(`${API_BASE}/api/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Failed to fetch bookings");
      return resp.json();
    },
    enabled: !!token,
  });

  const filteredBookings = (bookings as any[]).filter((b) => {
    if (activeTab === 0) return b.status === "pending" || b.status === "confirmed";
    return b.status === TABS[activeTab].status;
  });

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: C.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 12 + webTop }]}>
          <Text style={[styles.title, { color: C.text }]}>My Bookings</Text>
        </View>
        <View style={styles.centered}>
          <Ionicons name="calendar-outline" size={56} color={C.border} />
          <Text style={[styles.emptyTitle, { color: C.text }]}>Sign in to view bookings</Text>
          <Pressable
            style={[styles.signInBtn, { backgroundColor: C.primary }]}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.signInBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTop }]}>
        <Text style={[styles.title, { color: C.text }]}>My Bookings</Text>
        <Text style={[styles.subtitle, { color: C.textSecondary }]}>
          {filteredBookings.length} booking{filteredBookings.length !== 1 ? "s" : ""}
        </Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabsWrapper}>
        <FlatList
          horizontal
          data={TABS}
          keyExtractor={(_, i) => String(i)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
          renderItem={({ item, index }) => (
            <Pressable
              style={[
                styles.tab,
                activeTab === index && { backgroundColor: C.primary },
                activeTab !== index && { backgroundColor: C.surfaceSecondary },
              ]}
              onPress={() => setActiveTab(index)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === index ? "#fff" : C.textSecondary },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          )}
        />
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : filteredBookings.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="calendar-outline" size={56} color={C.border} />
          <Text style={[styles.emptyTitle, { color: C.text }]}>No bookings here</Text>
          <Text style={[styles.emptySubtitle, { color: C.textSecondary }]}>
            Book a field to get started
          </Text>
          <Pressable
            style={[styles.signInBtn, { backgroundColor: C.primary }]}
            onPress={() => router.push("/")}
          >
            <Text style={styles.signInBtnText}>Browse Fields</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredBookings}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <BookingCard booking={item} />}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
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
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 2,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  tabsWrapper: {
    marginBottom: 8,
  },
  tabsRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabText: {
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
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  signInBtn: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 8,
  },
  signInBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  list: { paddingTop: 4 },
});
