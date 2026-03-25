import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

interface Booking {
  id: number;
  fieldId: number;
  date: string;
  startHour: number;
  endHour: number;
  durationHours: number;
  totalPrice: number;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
  confirmedAt?: string | null;
  createdAt: string;
  field: {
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
  };
}

const STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "#00C853",
  cancelled: "#EF4444",
  completed: "#3B82F6",
  no_show: "#6B7280",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending Confirmation",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No Show",
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatHour(h: number): string {
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:00 ${period}`;
}

export default function BookingDetailScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState(false);
  const webTop = Platform.OS === "web" ? 67 : 0;

  const { data: booking, isLoading, refetch } = useQuery<Booking>({
    queryKey: ["booking", id],
    queryFn: async () => {
      const resp = await fetch(`${API_BASE}/api/bookings/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Booking not found");
      return resp.json();
    },
    enabled: !!token,
  });

  const handleConfirm = async () => {
    Alert.alert(
      "Confirm Attendance",
      "Are you confirming that you will attend this booking?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setActionLoading(true);
              const resp = await fetch(`${API_BASE}/api/bookings/${id}/confirm`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = await resp.json();
              if (!resp.ok) throw new Error(data.error || "Failed to confirm");
              await refetch();
              await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
              Alert.alert("Confirmed!", "Your attendance has been confirmed.");
            } catch (err: any) {
              Alert.alert("Error", err.message);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCancel = async () => {
    Alert.alert(
      "Cancel Booking",
      "Are you sure you want to cancel this booking?",
      [
        { text: "Keep Booking", style: "cancel" },
        {
          text: "Cancel Booking",
          style: "destructive",
          onPress: async () => {
            try {
              setActionLoading(true);
              const resp = await fetch(`${API_BASE}/api/bookings/${id}/cancel`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = await resp.json();
              if (!resp.ok) throw new Error(data.error || "Failed to cancel");
              await refetch();
              await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
              Alert.alert("Cancelled", "Your booking has been cancelled.");
            } catch (err: any) {
              Alert.alert("Error", err.message);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const openGoogleMaps = () => {
    if (!booking) return;
    const { latitude, longitude, name } = booking.field;
    const url = Platform.select({
      ios: `maps:0,0?q=${latitude},${longitude}`,
      android: `geo:0,0?q=${latitude},${longitude}(${name})`,
      default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
    });
    Linking.openURL(url!);
  };

  const getTimeUntilStart = (): string => {
    if (!booking) return "";
    const bookingDateTime = new Date(
      `${booking.date}T${String(booking.startHour).padStart(2, "0")}:00:00`
    );
    const now = new Date();
    const diff = bookingDateTime.getTime() - now.getTime();
    if (diff < 0) return "Started";
    const minutes = Math.floor(diff / (1000 * 60));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours < 24) return `${hours}h ${mins}m`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: C.background }]}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={[styles.centered, { backgroundColor: C.background }]}>
        <Text style={{ color: C.text }}>Booking not found</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: C.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const statusColor = STATUS_COLORS[booking.status] || C.textMuted;
  const canConfirm = booking.status === "pending";
  const canCancel = booking.status === "pending" || booking.status === "confirmed";
  const imageUri =
    booking.field.images?.[0] ||
    "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800";

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Image */}
        <View style={{ position: "relative" }}>
          <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
          <Pressable
            style={[styles.backBtn, { top: insets.top + 12 + webTop }]}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>

          {/* Status Badge */}
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{STATUS_LABELS[booking.status]}</Text>
          </View>
        </View>

        {/* Info */}
        <View style={styles.section}>
          <Text style={[styles.fieldName, { color: C.text }]}>{booking.field.name}</Text>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={C.textSecondary} />
            <Text style={[styles.location, { color: C.textSecondary }]}>{booking.field.location}</Text>
          </View>
        </View>

        {/* Details Card */}
        <View style={[styles.detailsCard, { backgroundColor: C.surface }]}>
          <DetailRow
            icon="calendar-outline"
            label="Date"
            value={formatDate(booking.date)}
          />
          <Divider />
          <DetailRow
            icon="time-outline"
            label="Time"
            value={`${formatHour(booking.startHour)} – ${formatHour(booking.endHour)}`}
          />
          <Divider />
          <DetailRow
            icon="hourglass-outline"
            label="Duration"
            value={`${booking.durationHours} hour${booking.durationHours !== 1 ? "s" : ""}`}
          />
          <Divider />
          <DetailRow
            icon="cash-outline"
            label="Total"
            value={`$${booking.totalPrice.toFixed(2)}`}
            valueColor={C.primary}
          />
          {booking.status === "pending" && (
            <>
              <Divider />
              <DetailRow
                icon="timer-outline"
                label="Starts In"
                value={getTimeUntilStart()}
                valueColor={C.warning}
              />
            </>
          )}
        </View>

        {/* Warning for pending */}
        {booking.status === "pending" && (
          <View style={[styles.warningCard, { backgroundColor: "#FEF3C7" }]}>
            <Ionicons name="warning-outline" size={18} color="#92400E" />
            <Text style={[styles.warningText, { color: "#92400E" }]}>
              Confirm your attendance at least 15 minutes before your booking time to avoid a no-show penalty of ${booking.totalPrice.toFixed(2)}.
            </Text>
          </View>
        )}

        {/* Location Button */}
        <View style={styles.section}>
          <Pressable
            style={({ pressed }) => [
              styles.locationBtn,
              { backgroundColor: C.surfaceSecondary, opacity: pressed ? 0.8 : 1 },
            ]}
            onPress={openGoogleMaps}
          >
            <MaterialCommunityIcons name="google-maps" size={20} color={C.primary} />
            <Text style={[styles.locationBtnText, { color: C.primary }]}>Open in Google Maps</Text>
            <Ionicons name="open-outline" size={16} color={C.primary} />
          </Pressable>
        </View>
      </ScrollView>

      {/* Action Buttons */}
      {(canConfirm || canCancel) && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
          {canConfirm && (
            <Pressable
              style={({ pressed }) => [
                styles.confirmBtn,
                { backgroundColor: C.primary, opacity: pressed ? 0.9 : 1 },
              ]}
              onPress={handleConfirm}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                  <Text style={styles.confirmBtnText}>Confirm Attendance</Text>
                </>
              )}
            </Pressable>
          )}
          {canCancel && (
            <Pressable
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: C.error, opacity: pressed ? 0.8 : 1 },
              ]}
              onPress={handleCancel}
              disabled={actionLoading}
            >
              <Text style={[styles.cancelBtnText, { color: C.error }]}>Cancel Booking</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  valueColor,
}: {
  icon: string;
  label: string;
  value: string;
  valueColor?: string;
}) {
  const C = Colors.light;
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLeft}>
        <Ionicons name={icon as any} size={16} color={C.textSecondary} />
        <Text style={[styles.detailLabel, { color: C.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.detailValue, { color: valueColor || C.text }]}>{value}</Text>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: "#F3F4F6", marginVertical: 4 }} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  image: { width: "100%", height: 240 },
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
  statusBadge: {
    position: "absolute",
    bottom: 12,
    right: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  statusText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  section: { paddingHorizontal: 16, paddingTop: 16, gap: 8 },
  fieldName: { fontSize: 22, fontFamily: "Inter_700Bold" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  location: { fontSize: 13, fontFamily: "Inter_400Regular" },
  detailsCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    gap: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  detailLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  detailLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 14, fontFamily: "Inter_600SemiBold", textAlign: "right", flex: 1, marginLeft: 12 },
  warningCard: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  warningText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 20 },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
  },
  locationBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", flex: 1 },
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
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  confirmBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  cancelBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  cancelBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
