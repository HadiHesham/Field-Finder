import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || "";
const redirectUri = AuthSession.makeRedirectUri({ scheme: "mobile" });

const discovery = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
};

export default function LoginScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { signIn, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const webTop = Platform.OS === "web" ? 67 : 0;

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri,
      responseType: AuthSession.ResponseType.Token,
      scopes: ["openid", "profile", "email"],
    },
    discovery
  );

  useEffect(() => {
    if (user) {
      router.back();
    }
  }, [user]);

  useEffect(() => {
    if (response?.type === "success") {
      handleGoogleSuccess(response);
    } else if (response?.type === "error") {
      Alert.alert("Sign in Error", "Failed to sign in with Google. Try the demo mode.");
    }
  }, [response]);

  const handleGoogleSuccess = async (resp: AuthSession.AuthSessionResult) => {
    try {
      setLoading(true);
      const params = (resp as any).params;
      const accessToken = (resp as any).authentication?.accessToken || params?.access_token;
      if (!accessToken) throw new Error("No access token");

      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const userInfo = await userInfoRes.json();

      const header = btoa(JSON.stringify({ alg: "none", typ: "JWT" }));
      const payload = btoa(
        JSON.stringify({
          sub: userInfo.sub,
          email: userInfo.email,
          name: userInfo.name,
          picture: userInfo.picture,
        })
      );
      const idToken = `${header}.${payload}.google_access`;
      await signIn(idToken);
      router.back();
    } catch (err: any) {
      Alert.alert("Sign in Error", err.message || "Failed to sign in");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    try {
      setLoading(true);
      const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
      const payload = btoa(
        JSON.stringify({
          sub: "demo_user_123",
          email: "demo@footballapp.com",
          name: "Demo Player",
          picture:
            "https://ui-avatars.com/api/?name=Demo+Player&background=00C853&color=fff",
        })
      );
      const demoToken = `${header}.${payload}.demo_signature`;
      await signIn(demoToken);
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={{ paddingTop: insets.top + 12 + webTop, paddingHorizontal: 16 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.text} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={[styles.logoContainer, { backgroundColor: C.primary }]}>
          <MaterialCommunityIcons name="soccer" size={48} color="#fff" />
        </View>

        <Text style={[styles.appName, { color: C.text }]}>Football Booking</Text>
        <Text style={[styles.tagline, { color: C.textSecondary }]}>
          Book your field, play your game
        </Text>

        <View style={styles.features}>
          {[
            { icon: "calendar-check", text: "Easy field booking" },
            { icon: "map-marker", text: "Find fields near you" },
            { icon: "bell-check", text: "Smart reminders" },
          ].map((item) => (
            <View key={item.text} style={styles.featureRow}>
              <View style={[styles.featureIcon, { backgroundColor: C.primary + "22" }]}>
                <MaterialCommunityIcons
                  name={item.icon as any}
                  size={18}
                  color={C.primary}
                />
              </View>
              <Text style={[styles.featureText, { color: C.text }]}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 32 }]}>
        {GOOGLE_CLIENT_ID ? (
          <Pressable
            style={({ pressed }) => [
              styles.googleBtn,
              { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
            ]}
            onPress={() => promptAsync()}
            disabled={loading || !request}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color="#fff" />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </Pressable>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.demoBtn,
            { borderColor: C.border, opacity: pressed ? 0.8 : 1 },
          ]}
          onPress={handleDemoSignIn}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={C.textSecondary} size="small" />
          ) : (
            <Text style={[styles.demoBtnText, { color: C.textSecondary }]}>
              Continue with Demo Account
            </Text>
          )}
        </Pressable>

        <Text style={[styles.disclaimer, { color: C.textMuted }]}>
          By signing in, you agree to our Terms of Service
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  logoContainer: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    shadowColor: "#00C853",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  appName: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  tagline: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginBottom: 8,
  },
  features: {
    width: "100%",
    gap: 12,
    marginTop: 8,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  bottom: {
    paddingHorizontal: 24,
    gap: 12,
  },
  googleBtn: {
    backgroundColor: "#00C853",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
  googleBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  demoBtn: {
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    minHeight: 52,
  },
  demoBtnText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  disclaimer: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginTop: 4,
  },
});
