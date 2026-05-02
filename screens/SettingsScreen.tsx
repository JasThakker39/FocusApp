import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { RootStackParamList } from "../types/navigation";
import { GOOGLE_CLIENT_ID, GOOGLE_CALENDAR_SCOPE } from "../constants/google";
import {
  signOut,
  getValidAccessToken,
  getRedirectUri,
} from "../services/googleAuth";
import { save, load, KEYS } from "../storage/storage";
import { GoogleTokens } from "../services/googleAuth";

WebBrowser.maybeCompleteAuthSession();

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, "Settings">;
};

type MenuItem = {
  label: string;
  subtitle: string;
  route: keyof RootStackParamList;
};

const MENU_ITEMS: MenuItem[] = [
  {
    label: "Manage tags",
    subtitle: "Add or remove task tags",
    route: "TagsSettings",
  },
  {
    label: "Session labels",
    subtitle: "Rename focus and break sessions",
    route: "LabelsSettings",
  },
];

const DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

export default function SettingsScreen({ navigation }: Props) {
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const redirectUri = 'https://auth.expo.io/@jasthakker/focusapp';
  console.log("Redirect URI:", redirectUri);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      scopes: [GOOGLE_CALENDAR_SCOPE],
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
      extraParams: {
        access_type: "offline", // needed to get a refresh token
        prompt: "consent", // forces refresh token to be returned
      },
    },
    DISCOVERY,
  );

  // Check if already connected on mount
  useEffect(() => {
    async function checkConnection() {
      const token = await getValidAccessToken();
      setIsConnected(!!token);
      setLoading(false);
    }
    checkConnection();
  }, []);

  // Handle OAuth response
  useEffect(() => {
    if (!response || response.type !== "success") return;

    async function handleSuccess() {
      const successResponse = response as AuthSession.AuthSessionResult & {
        type: "success";
        params: Record<string, string>;
      };
      const code = successResponse.params.code;
      const codeVerifier = request?.codeVerifier;

      if (!code || !codeVerifier) return;

      try {
        const tokenResponse = await fetch(DISCOVERY.tokenEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: GOOGLE_CLIENT_ID,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
            code_verifier: codeVerifier,
          }).toString(),
        });

        const data = await tokenResponse.json();

        if (!tokenResponse.ok) {
          Alert.alert(
            "Connection failed",
            data.error_description ?? "Could not connect to Google Calendar.",
          );
          return;
        }

        const tokens: GoogleTokens = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt: Date.now() + data.expires_in * 1000,
        };

        await save(KEYS.GOOGLE_TOKENS, tokens);
        setIsConnected(true);
        Alert.alert("Connected!", "Google Calendar is now linked to your app.");
      } catch (e) {
        Alert.alert(
          "Error",
          "Something went wrong connecting to Google Calendar.",
        );
        console.error(e);
      }
    }

    handleSuccess();
  }, [response]);

  async function handleDisconnect() {
    Alert.alert(
      "Disconnect Google Calendar?",
      "Your schedule blocks will remain but will no longer sync with Google Calendar.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: async () => {
            await signOut();
            setIsConnected(false);
          },
        },
      ],
    );
  }

  return (
    <View style={styles.screen}>
      {/* ── App preferences ── */}
      <Text style={styles.sectionTitle}>Preferences</Text>
      {MENU_ITEMS.map((item) => (
        <TouchableOpacity
          key={item.route}
          style={styles.menuItem}
          onPress={() => navigation.navigate(item.route)}
          activeOpacity={0.7}
        >
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Text style={styles.menuSub}>{item.subtitle}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      ))}

      {/* ── Google Calendar ── */}
      <Text style={[styles.sectionTitle, { marginTop: 28 }]}>
        Google Calendar
      </Text>

      {loading ? (
        <View style={styles.menuItem}>
          <Text style={styles.menuSub}>Checking connection...</Text>
        </View>
      ) : isConnected ? (
        <View style={styles.menuItem}>
          <View style={styles.menuTextGroup}>
            <View style={styles.connectedRow}>
              <View style={styles.connectedDot} />
              <Text style={styles.menuLabel}>Connected</Text>
            </View>
            <Text style={styles.menuSub}>Your calendar is linked</Text>
          </View>
          <TouchableOpacity
            onPress={handleDisconnect}
            style={styles.disconnectBtn}
          >
            <Text style={styles.disconnectBtnText}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => promptAsync()}
          activeOpacity={0.7}
          disabled={!request}
        >
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuLabel}>Connect Google Calendar</Text>
            <Text style={styles.menuSub}>
              Import and export calendar events
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f9f9f9", padding: 16 },
  sectionTitle: {
    fontSize: 13,
    color: "#888",
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: "#e0e0e0",
    marginBottom: 10,
  },
  menuTextGroup: { flex: 1 },
  menuLabel: {
    fontSize: 15,
    fontWeight: "500",
    color: "#222",
    marginBottom: 2,
  },
  menuSub: { fontSize: 13, color: "#888" },
  chevron: { fontSize: 22, color: "#bbb", marginLeft: 8 },
  connectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  connectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#1D9E75",
  },
  disconnectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "#E24B4A",
  },
  disconnectBtnText: { fontSize: 13, color: "#E24B4A", fontWeight: "500" },
});
