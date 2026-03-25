import { Feather, Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

interface Penalty {
  id: number;
  amount: number;
  status: "unpaid" | "paid";
  paidAt?: string | null;
  createdAt: string;
  booking: {
    id: number;
    date: string;
    startHour: number;
    totalPrice: number;
    field: {
      name: string;
    };
  };
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ProfileScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { user, token, signOut, refreshUser } = useAuth();
  const webTop = Platform.OS === "web" ? 67 : 0;

  const { data: penalties = [], isLoading, refetch, isRefetching } = useQuery<Penalty[]>({
    queryKey: ["penalties", token],
    queryFn: async () => {
      if (!token) return [];
      const resp = await fetch(`${API_BASE}/api/penalties`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Failed to fetch penalties");
      return resp.json();
    },
    enabled: !!token,
  });

  const unpaidPenalties = (penalties as Penalty[]).filter((p) => p.status === "unpaid");
  const totalUnpaid = unpaidPenalties.reduce((sum, p) => sum + p.amount, 0);

  const handlePayPenalty = async (penaltyId: number, amount: number) => {
    Alert.alert(
      "Pay Penalty",
      `Are you sure you want to pay the no-show penalty of $${amount.toFixed(2)}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Pay Now",
          onPress: async () => {
            try {
              const resp = await fetch(`${API_BASE}/api/penalties/${penaltyId}/pay`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              if (!resp.ok) throw new Error("Payment failed");
              await refetch();
              await refreshUser();
              Alert.alert("Payment Successful", "Your penalty has been paid.");
            } catch {
              Alert.alert("Error", "Failed to process payment. Try again.");
            }
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => signOut(),
      },
    ]);
  };

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: C.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 12 + webTop }]}>
          <Text style={[styles.title, { color: C.text }]}>Profile</Text>
        </View>
        <View style={styles.centered}>
          <Ionicons name="person-circle-outline" size={64} color={C.border} />
          <Text style={[styles.emptyTitle, { color: C.text }]}>Not signed in</Text>
          <Text style={[styles.emptySubtitle, { color: C.textSecondary }]}>
            Sign in to manage your bookings
          </Text>
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: C.primary }]}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.primaryBtnText}>Sign In with Google</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: C.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={async () => {
            await Promise.all([refetch(), refreshUser()]);
          }}
          tintColor={C.primary}
        />
      }
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTop }]}>
        <Text style={[styles.title, { color: C.text }]}>Profile</Text>
      </View>

      {/* User Card */}
      <View style={[styles.userCard, { backgroundColor: C.surface }]}>
        {user.avatar ? (
          <Image source={{ uri: user.avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: C.primary }]}>
            <Text style={styles.avatarInitial}>{user.name[0]?.toUpperCase()}</Text>
          </View>
        )}
        <View style={styles.userInfo}>
          <Text style={[styles.userName, { color: C.text }]}>{user.name}</Text>
          <Text style={[styles.userEmail, { color: C.textSecondary }]}>{user.email}</Text>
        </View>
      </View>

      {/* Unpaid Penalty Warning */}
      {user.hasUnpaidPenalties && (
        <View style={[styles.warningBanner, { backgroundColor: "#FEF2F2" }]}>
          <Ionicons name="warning" size={20} color={C.error} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.warningTitle, { color: C.error }]}>New Bookings Blocked</Text>
            <Text style={[styles.warningText, { color: "#991B1B" }]}>
              Pay your outstanding penalty of ${totalUnpaid.toFixed(2)} to make new bookings.
            </Text>
          </View>
        </View>
      )}

      {/* Penalties Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: C.text }]}>
          Penalties {unpaidPenalties.length > 0 && `(${unpaidPenalties.length} unpaid)`}
        </Text>

        {(penalties as Penalty[]).length === 0 ? (
          <View style={[styles.emptySection, { backgroundColor: C.surface }]}>
            <Ionicons name="checkmark-circle-outline" size={36} color={C.primary} />
            <Text style={[styles.emptySectionText, { color: C.textSecondary }]}>
              No penalties
            </Text>
          </View>
        ) : (
          (penalties as Penalty[]).map((penalty) => (
            <View key={penalty.id} style={[styles.penaltyCard, { backgroundColor: C.surface }]}>
              <View style={styles.penaltyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.penaltyField, { color: C.text }]}>
                    {penalty.booking.field.name}
                  </Text>
                  <Text style={[styles.penaltyDate, { color: C.textSecondary }]}>
                    {formatDate(penalty.booking.date)}
                  </Text>
                  <Text style={[styles.penaltyReason, { color: C.textMuted }]}>
                    No-show penalty
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 8 }}>
                  <Text style={[styles.penaltyAmount, { color: penalty.status === "unpaid" ? C.error : C.primary }]}>
                    ${penalty.amount.toFixed(2)}
                  </Text>
                  {penalty.status === "unpaid" ? (
                    <Pressable
                      style={[styles.payBtn, { backgroundColor: C.error }]}
                      onPress={() => handlePayPenalty(penalty.id, penalty.amount)}
                    >
                      <Text style={styles.payBtnText}>Pay Now</Text>
                    </Pressable>
                  ) : (
                    <View style={[styles.paidBadge, { backgroundColor: C.primary + "22" }]}>
                      <Text style={[styles.paidText, { color: C.primary }]}>Paid</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Sign Out */}
      <Pressable
        style={({ pressed }) => [
          styles.signOutBtn,
          { backgroundColor: "#FEF2F2", opacity: pressed ? 0.8 : 1 },
        ]}
        onPress={handleSignOut}
      >
        <Feather name="log-out" size={18} color={C.error} />
        <Text style={[styles.signOutText, { color: C.error }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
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
    textAlign: "center",
    paddingHorizontal: 32,
  },
  primaryBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 24,
    marginTop: 12,
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  userCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    color: "#fff",
    fontSize: 24,
    fontFamily: "Inter_700Bold",
  },
  userInfo: { flex: 1 },
  userName: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  userEmail: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  warningBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  warningTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  warningText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
  },
  emptySection: {
    padding: 24,
    borderRadius: 16,
    alignItems: "center",
    gap: 8,
  },
  emptySectionText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  penaltyCard: {
    padding: 14,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  penaltyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  penaltyField: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  penaltyDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  penaltyReason: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  penaltyAmount: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  payBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  payBtnText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  paidBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  paidText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  signOutBtn: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signOutText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
