import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { GOOGLE_CLIENT_ID, GOOGLE_CALENDAR_SCOPE } from "../constants/google";
import { save, load, remove, KEYS } from "../storage/storage";

// Required for the OAuth browser flow to work correctly on iOS
WebBrowser.maybeCompleteAuthSession();

const DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

export type GoogleTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in ms
};

// Build the redirect URI — uses your Expo username + slug
export function getRedirectUri(): string {
  return "https://auth.expo.io/@jasthakker/focusapp";
}

// Exchange authorization code for access + refresh tokens
async function fetchTokens(
  code: string,
  codeVerifier: string,
): Promise<GoogleTokens> {
  const redirectUri = 'https://auth.expo.io/@jasthakker/focusapp';

  const response = await fetch(DISCOVERY.tokenEndpoint, {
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

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      `Token exchange failed: ${data.error_description ?? data.error}`,
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
}

// Use refresh token to get a new access token silently
export async function refreshAccessToken(
  refreshToken: string,
): Promise<GoogleTokens> {
  const response = await fetch(DISCOVERY.tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: GOOGLE_CLIENT_ID,
      grant_type: "refresh_token",
    }).toString(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      `Token refresh failed: ${data.error_description ?? data.error}`,
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: refreshToken, // refresh token doesn't change
    expiresAt: Date.now() + data.expires_in * 1000,
  };
}

// Returns a valid access token — refreshes automatically if expired
export async function getValidAccessToken(): Promise<string | null> {
  try {
    const tokens = await load<GoogleTokens | null>(KEYS.GOOGLE_TOKENS, null);
    if (!tokens) return null;

    // If token expires in less than 5 minutes, refresh it
    if (Date.now() >= tokens.expiresAt - 5 * 60 * 1000) {
      const refreshed = await refreshAccessToken(tokens.refreshToken);
      await save(KEYS.GOOGLE_TOKENS, refreshed);
      return refreshed.accessToken;
    }

    return tokens.accessToken;
  } catch {
    return null;
  }
}

// Sign out — removes stored tokens
export async function signOut(): Promise<void> {
  await remove(KEYS.GOOGLE_TOKENS);
}

// Main sign in function — call this when user taps "Connect Google Calendar"
// Returns true if successful
export async function signInWithGoogle(
  promptAsync: () => Promise<AuthSession.AuthSessionResult>,
): Promise<GoogleTokens | null> {
  try {
    const result = await promptAsync();

    if (result.type !== "success") return null;

    const { code, state } = result.params;
    if (!code) return null;

    // codeVerifier is stored on the request object — passed via closure
    const tokens = await fetchTokens(code, (result as any).codeVerifier ?? "");
    await save(KEYS.GOOGLE_TOKENS, tokens);
    return tokens;
  } catch (e) {
    console.error("Google sign in error:", e);
    return null;
  }
}
