import AsyncStorage from "@react-native-async-storage/async-storage";

const CURRENT_VERSION = 1;

type StoredValue<T> = {
  version: number;
  data: T;
};

// Save — wraps value with version metadata
export async function save<T>(key: string, value: T): Promise<void> {
  try {
    const payload: StoredValue<T> = {
      version: CURRENT_VERSION,
      data: value,
    };
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  } catch (e) {
    console.error(`Storage save error [${key}]:`, e);
  }
}

// Load — reads and unwraps versioned value
// Returns fallback if key doesn't exist or version doesn't match
export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;

    const parsed = JSON.parse(raw) as StoredValue<T>;

    // If version mismatch — stored data has old shape, use fallback
    if (parsed.version !== CURRENT_VERSION) {
      console.warn(`Storage version mismatch for [${key}] — using fallback`);
      return fallback;
    }

    return parsed.data;
  } catch (e) {
    console.error(`Storage load error [${key}]:`, e);
    return fallback;
  }
}

// Delete a single key
export async function remove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.error(`Storage remove error [${key}]:`, e);
  }
}

// Clear all app storage — useful during development
export async function clearAll(): Promise<void> {
  try {
    await AsyncStorage.clear();
  } catch (e) {
    console.error("Storage clearAll error:", e);
  }
}

// All storage keys in one place
export const KEYS = {
  TASKS: "focus_app_tasks",
  TAGS: "focus_app_tags",
  BLOCKS: "focus_app_blocks",
  SETTINGS: "focus_app_settings",
  GOOGLE_TOKENS: "focus_app_google_tokens",
};
