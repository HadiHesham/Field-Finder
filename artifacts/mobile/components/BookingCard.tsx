import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";

interface Field {
  id: number;
  name: string;
  location: string;
  images: string[];
  latitude: number;
  longitude: number;
}

interface BookingWithField {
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
  field: Field;
}

interface BookingCardProps {
  booking: BookingWithField;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No Show",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "#00C853",
  cancelled: "#EF4444",
  completed: "#3B82F6",
  no_show: "#6B7280",
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function formatHour(h: number): string {
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:00 ${period}`;
}

export function BookingCard({ booking }: BookingCardProps) {
  const C = Colors.light;
  const statusColor = STATUS_COLORS[booking.status] || C.textMuted;
  const imageUri = booking.field.images?.[0] || "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800";

  return (
    <Pressable
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.93 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}
      onPress={() => router.push({ pathname: "/booking/[id]", params: { id: booking.id } })}
    >
      <View style={styles.row}>
        <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />

        <View style={styles.info}>
          <View style={styles.topRow}>
            <Text style={[styles.fieldName, { color: C.text }]} numberOfLines={1}>
              {booking.field.name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + "22" }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>
                {STATUS_LABELS[booking.status]}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={13} color={C.textSecondary} />
            <Text style={[styles.detail, { color: C.textSecondary }]}>{formatDate(booking.date)}</Text>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={13} color={C.textSecondary} />
            <Text style={[styles.detail, { color: C.textSecondary }]}>
              {formatHour(booking.startHour)} – {formatHour(booking.endHour)}
            </Text>
          </View>

          <View style={styles.bottomRow}>
            <Text style={[styles.price, { color: C.primary }]}>
              ${booking.totalPrice.toFixed(2)}
            </Text>
            <Text style={[styles.duration, { color: C.textMuted }]}>
              {booking.durationHours}h
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  fieldName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  detail: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  price: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  duration: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
