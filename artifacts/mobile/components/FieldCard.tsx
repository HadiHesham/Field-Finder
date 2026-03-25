import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Dimensions, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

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
}

interface FieldCardProps {
  field: Field;
}

export function FieldCard({ field }: FieldCardProps) {
  const C = Colors.light;
  const imageUri = field.images?.[0] || "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800";

  return (
    <Pressable
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.93 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}
      onPress={() => router.push({ pathname: "/field/[id]", params: { id: field.id } })}
    >
      <View style={styles.imageContainer}>
        <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
        <View style={styles.priceBadge}>
          <Text style={styles.priceText}>${field.pricePerHour.toFixed(0)}<Text style={styles.priceUnit}>/hr</Text></Text>
        </View>
      </View>

      <View style={styles.info}>
        <Text style={[styles.name, { color: C.text }]} numberOfLines={1}>
          {field.name}
        </Text>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={13} color={C.textSecondary} />
          <Text style={[styles.location, { color: C.textSecondary }]} numberOfLines={1}>
            {field.location}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.hoursRow}>
            <Ionicons name="time-outline" size={13} color={C.textMuted} />
            <Text style={[styles.hours, { color: C.textMuted }]}>
              {field.availableFrom}:00 – {field.availableTo}:00
            </Text>
          </View>

          <View style={[styles.bookBtn, { backgroundColor: C.primary }]}>
            <Text style={styles.bookText}>Book</Text>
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    overflow: "hidden",
  },
  imageContainer: {
    position: "relative",
  },
  image: {
    width: "100%",
    height: 180,
  },
  priceBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#00C853",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  priceText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  priceUnit: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  info: {
    padding: 14,
    gap: 6,
  },
  name: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  location: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  hours: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  bookBtn: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bookText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
