import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
const { width } = Dimensions.get("window");

interface Field {
  id: number;
  name: string;
  location: string;
  pricePerHour: number;
  latitude: number;
  longitude: number;
  images: string[];
  description?: string | null;
  availableFrom: number;
  availableTo: number;
  isActive: boolean;
}

interface TimeSlot {
  hour: number;
  available: boolean;
}

function formatHour(h: number): string {
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:00 ${period}`;
}

function getToday(): string {
  const now = new Date();
  return now.toISOString().split("T")[0];
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export default function FieldDetailScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, token } = useAuth();
  const queryClient = useQueryClient();

  const today = getToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedStartHour, setSelectedStartHour] = useState<number | null>(null);
  const [duration, setDuration] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [booking, setBooking] = useState(false);
  const webTop = Platform.OS === "web" ? 67 : 0;

  const dates = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => addDays(today, i));
  }, [today]);

  const { data: field, isLoading: fieldLoading } = useQuery<Field>({
    queryKey: ["field", id],
    queryFn: async () => {
      const resp = await fetch(`${API_BASE}/api/fields/${id}`);
      if (!resp.ok) throw new Error("Field not found");
      return resp.json();
    },
  });

  const { data: slots = [], isLoading: slotsLoading } = useQuery<TimeSlot[]>({
    queryKey: ["availability", id, selectedDate],
    queryFn: async () => {
      const resp = await fetch(`${API_BASE}/api/fields/${id}/availability?date=${selectedDate}`);
      if (!resp.ok) throw new Error("Failed to load availability");
      return resp.json();
    },
    enabled: !!id,
  });

  // Validate that all selected hours are available
  const selectedSlotsValid = useMemo(() => {
    if (selectedStartHour === null) return false;
    for (let h = selectedStartHour; h < selectedStartHour + duration; h++) {
      const slot = slots.find((s) => s.hour === h);
      if (!slot || !slot.available) return false;
    }
    return true;
  }, [selectedStartHour, duration, slots]);

  const totalPrice = field ? field.pricePerHour * duration : 0;

  const openGoogleMaps = () => {
    if (!field) return;
    const url = Platform.select({
      ios: `maps:0,0?q=${field.latitude},${field.longitude}`,
      android: `geo:0,0?q=${field.latitude},${field.longitude}(${field.name})`,
      default: `https://www.google.com/maps/search/?api=1&query=${field.latitude},${field.longitude}`,
    });
    Linking.openURL(url!);
  };

  const handleBook = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (user.hasUnpaidPenalties) {
      Alert.alert(
        "Booking Blocked",
        "You have unpaid penalties. Please pay them in your profile before making new bookings."
      );
      return;
    }

    if (!selectedSlotsValid || selectedStartHour === null) {
      Alert.alert("Select Time", "Please select a valid time slot.");
      return;
    }

    Alert.alert(
      "Confirm Booking",
      `Book ${field!.name}\n${formatDisplayDate(selectedDate)}\n${formatHour(selectedStartHour)} – ${formatHour(selectedStartHour + duration)}\nTotal: $${totalPrice.toFixed(2)}\n\nRemember to confirm your booking at least 15 minutes before your reservation time to avoid a penalty.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Book Now",
          onPress: async () => {
            try {
              setBooking(true);
              const resp = await fetch(`${API_BASE}/api/bookings`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  fieldId: field!.id,
                  date: selectedDate,
                  startHour: selectedStartHour,
                  durationHours: duration,
                }),
              });
              const data = await resp.json();
              if (!resp.ok) throw new Error(data.error || "Booking failed");

              await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
              await queryClient.invalidateQueries({ queryKey: ["availability", id, selectedDate] });

              Alert.alert(
                "Booking Confirmed!",
                "Your field has been booked. Remember to confirm attendance at least 15 minutes before your reservation.",
                [{ text: "View Booking", onPress: () => router.push({ pathname: "/booking/[id]", params: { id: data.id } }) }]
              );
            } catch (err: any) {
              Alert.alert("Booking Failed", err.message);
            } finally {
              setBooking(false);
            }
          },
        },
      ]
    );
  };

  if (fieldLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: C.background }]}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  if (!field) {
    return (
      <View style={[styles.centered, { backgroundColor: C.background }]}>
        <Text style={{ color: C.text }}>Field not found</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: C.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Images */}
        <View style={{ position: "relative" }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / width);
              setImageIndex(idx);
            }}
          >
            {(field.images.length > 0 ? field.images : ["https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800"]).map(
              (uri, i) => (
                <Image key={i} source={{ uri }} style={[styles.image, { width }]} resizeMode="cover" />
              )
            )}
          </ScrollView>

          {/* Back button */}
          <Pressable
            style={[styles.backBtn, { top: insets.top + 12 + webTop }]}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>

          {/* Image dots */}
          {field.images.length > 1 && (
            <View style={styles.dots}>
              {field.images.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    { backgroundColor: i === imageIndex ? "#fff" : "rgba(255,255,255,0.5)" },
                  ]}
                />
              ))}
            </View>
          )}

          {/* Price badge */}
          <View style={[styles.priceBadge, { backgroundColor: C.primary }]}>
            <Text style={styles.priceText}>${field.pricePerHour.toFixed(0)}/hr</Text>
          </View>
        </View>

        {/* Field Info */}
        <View style={styles.section}>
          <Text style={[styles.fieldName, { color: C.text }]}>{field.name}</Text>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={15} color={C.textSecondary} />
            <Text style={[styles.location, { color: C.textSecondary }]}>{field.location}</Text>
            <Pressable
              style={[styles.mapsBtn, { backgroundColor: C.primary + "18" }]}
              onPress={openGoogleMaps}
            >
              <MaterialCommunityIcons name="google-maps" size={15} color={C.primary} />
              <Text style={[styles.mapsBtnText, { color: C.primary }]}>Open Map</Text>
            </Pressable>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.infoChip, { backgroundColor: C.surfaceSecondary }]}>
              <Ionicons name="time-outline" size={14} color={C.textSecondary} />
              <Text style={[styles.infoChipText, { color: C.textSecondary }]}>
                {formatHour(field.availableFrom)} – {formatHour(field.availableTo)}
              </Text>
            </View>
          </View>

          {field.description && (
            <Text style={[styles.description, { color: C.textSecondary }]}>
              {field.description}
            </Text>
          )}
        </View>

        {/* Date Picker */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.text }]}>Select Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
            <View style={styles.datesRow}>
              {dates.map((d) => {
                const isSelected = d === selectedDate;
                const dateObj = new Date(d);
                return (
                  <Pressable
                    key={d}
                    style={[
                      styles.dateChip,
                      isSelected
                        ? { backgroundColor: C.primary }
                        : { backgroundColor: C.surfaceSecondary },
                    ]}
                    onPress={() => {
                      setSelectedDate(d);
                      setSelectedStartHour(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.dateDay,
                        { color: isSelected ? "#fff" : C.textMuted },
                      ]}
                    >
                      {dateObj.toLocaleDateString("en-US", { weekday: "short" })}
                    </Text>
                    <Text
                      style={[
                        styles.dateNum,
                        { color: isSelected ? "#fff" : C.text },
                      ]}
                    >
                      {dateObj.getDate()}
                    </Text>
                    <Text
                      style={[
                        styles.dateMon,
                        { color: isSelected ? "#fff" : C.textMuted },
                      ]}
                    >
                      {dateObj.toLocaleDateString("en-US", { month: "short" })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Time Slots */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.text }]}>Select Time</Text>
          {slotsLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 8 }} />
          ) : (
            <View style={styles.slotsGrid}>
              {slots.map((slot) => {
                const isSelected = selectedStartHour === slot.hour;
                const isInRange =
                  selectedStartHour !== null &&
                  slot.hour > selectedStartHour &&
                  slot.hour < selectedStartHour + duration;
                return (
                  <Pressable
                    key={slot.hour}
                    style={[
                      styles.slotChip,
                      !slot.available && styles.slotUnavailable,
                      isSelected && { backgroundColor: C.primary },
                      isInRange && { backgroundColor: C.primary + "44" },
                      slot.available && !isSelected && !isInRange && { backgroundColor: C.surfaceSecondary },
                    ]}
                    onPress={() => {
                      if (!slot.available) return;
                      setSelectedStartHour(isSelected ? null : slot.hour);
                    }}
                    disabled={!slot.available}
                  >
                    <Text
                      style={[
                        styles.slotText,
                        !slot.available && { color: C.textMuted },
                        isSelected && { color: "#fff" },
                        isInRange && { color: C.primary },
                        slot.available && !isSelected && !isInRange && { color: C.text },
                      ]}
                    >
                      {formatHour(slot.hour)}
                    </Text>
                    {!slot.available && (
                      <View style={styles.slotX}>
                        <Ionicons name="close" size={10} color={C.textMuted} />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Duration */}
        {selectedStartHour !== null && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: C.text }]}>Duration</Text>
            <View style={styles.durationRow}>
              {[1, 2, 3, 4].map((d) => {
                const valid = slots
                  .filter((s) => s.hour >= selectedStartHour && s.hour < selectedStartHour + d)
                  .every((s) => s.available);
                return (
                  <Pressable
                    key={d}
                    style={[
                      styles.durationChip,
                      duration === d && valid && { backgroundColor: C.primary },
                      (duration !== d || !valid) && { backgroundColor: C.surfaceSecondary },
                      !valid && { opacity: 0.4 },
                    ]}
                    onPress={() => valid && setDuration(d)}
                    disabled={!valid}
                  >
                    <Text
                      style={[
                        styles.durationText,
                        { color: duration === d && valid ? "#fff" : C.textSecondary },
                      ]}
                    >
                      {d}h
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Book Button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        {selectedStartHour !== null && selectedSlotsValid && (
          <View style={styles.priceSummary}>
            <Text style={[styles.summaryLabel, { color: C.textSecondary }]}>
              {formatHour(selectedStartHour)} – {formatHour(selectedStartHour + duration)} • {duration}h
            </Text>
            <Text style={[styles.summaryPrice, { color: C.primary }]}>
              ${totalPrice.toFixed(2)}
            </Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.bookBtn,
            { backgroundColor: selectedSlotsValid ? C.primary : C.border },
            { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
          ]}
          onPress={handleBook}
          disabled={booking}
        >
          {booking ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.bookBtnText}>
              {selectedStartHour === null ? "Select a time slot" : `Book Now`}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  image: { height: 280 },
  backBtn: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  dots: {
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  priceBadge: {
    position: "absolute",
    bottom: 12,
    right: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  priceText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold" },
  section: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  fieldName: { fontSize: 22, fontFamily: "Inter_700Bold" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  location: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  mapsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  mapsBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  infoRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  infoChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 4,
  },
  infoChipText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  description: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  datesRow: { flexDirection: "row", paddingHorizontal: 16, gap: 8 },
  dateChip: {
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    minWidth: 58,
  },
  dateDay: { fontSize: 11, fontFamily: "Inter_500Medium" },
  dateNum: { fontSize: 20, fontFamily: "Inter_700Bold", marginVertical: 2 },
  dateMon: { fontSize: 10, fontFamily: "Inter_400Regular" },
  slotsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slotChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    position: "relative",
  },
  slotUnavailable: { backgroundColor: "#F3F4F6" },
  slotText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  slotX: { position: "absolute", top: 2, right: 2 },
  durationRow: { flexDirection: "row", gap: 10 },
  durationChip: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
  },
  durationText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    paddingTop: 12,
    paddingHorizontal: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 12,
    gap: 10,
  },
  priceSummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  summaryPrice: { fontSize: 20, fontFamily: "Inter_700Bold" },
  bookBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  bookBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
