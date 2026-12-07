import { ThemeMode } from "@/constants/Colors";
import { useArticleCacheStore } from "@/stores/articleCache.store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { Appearance } from "react-native";
import { create } from "zustand";

export type NotificationPreference = "granted" | "denied" | null;

// User settings that persist between app launches.
export type Preferences = {
    // Whether the user has finished the first-run onboarding screens.
    onboarded: boolean;
    // Reading text size for the article screen. 1 = normal.
    fontScale: number;
    // Open Wikipedia links inside the app (true) — kept as a setting so
    // it is easy to extend later.
    openLinksInApp: boolean;
    // User notification permission status. Defaults to null until asked on first launch.
    notificationPermission: NotificationPreference;
    // Theme mode: "system" | "light" | "dark". Defaults to "system".
    theme: ThemeMode;
    // Wikipedia edition language code (e.g. "en", "es", "fr") or "system". Defaults to "system".
    language: string;
};

export interface PreferencesState extends Preferences {
    isLoaded: boolean;
    // Current device language code (e.g. "en"), kept in sync with OS locale changes.
    systemLanguage: string;
    // Effective Wikipedia language code ("system" resolved to systemLanguage).
    resolvedLanguage: string;
    loadPreferences: () => Promise<void>;
    setPreference: <K extends keyof Preferences>(
        key: K,
        value: Preferences[K],
    ) => void;
    syncSystemLanguage: () => void;
    completeOnboarding: () => void;
    resetPreferences: () => Promise<void>;
}

const STORAGE_KEY = "preferences";

export const getSystemLanguage = (): string => {
    try {
        const languageCode = getLocales()[0]?.languageCode;
        return languageCode ? languageCode.toLowerCase() : "en";
    } catch {
        return "en";
    }
};

export const resolveLanguage = (
    language: string,
    systemLanguage: string = getSystemLanguage(),
): string => {
    if (!language || language === "system") {
        return systemLanguage || "en";
    }
    return language;
};

export const DEFAULTS: Preferences = {
    onboarded: false,
    fontScale: 1,
    openLinksInApp: true,
    notificationPermission: null,
    theme: "system",
    language: "system",
};

// Available reading sizes shown in Settings.
export const FONT_SCALES = [
    { label: "Small", value: 0.9 },
    { label: "Default", value: 1 },
    { label: "Large", value: 1.15 },
    { label: "XL", value: 1.3 },
];

const syncAppearance = (theme: ThemeMode) => {
    Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);
};

const rescheduleNotificationsForLanguage = () => {
    void import("@/services/notification")
        .then(({ rescheduleTomorrowFeaturedNotification }) =>
            rescheduleTomorrowFeaturedNotification(),
        )
        .catch((error) =>
            console.warn(
                "Failed to reschedule notifications after language change:",
                error,
            ),
        );
};

let loadPromise: Promise<void> | null = null;
const initialSystemLanguage = getSystemLanguage();

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
    ...DEFAULTS,
    isLoaded: false,
    systemLanguage: initialSystemLanguage,
    resolvedLanguage: resolveLanguage(DEFAULTS.language, initialSystemLanguage),

    loadPreferences: async () => {
        if (loadPromise) {
            return loadPromise;
        }

        loadPromise = (async () => {
            const systemLanguage = getSystemLanguage();
            try {
                const raw = await AsyncStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const stored = JSON.parse(raw) as Partial<Preferences>;
                    const merged: Preferences = { ...DEFAULTS, ...stored };
                    set({
                        ...merged,
                        systemLanguage,
                        resolvedLanguage: resolveLanguage(
                            merged.language,
                            systemLanguage,
                        ),
                        isLoaded: true,
                    });
                    syncAppearance(merged.theme);
                    return;
                }
            } catch (error) {
                console.warn("Failed to load preferences from storage:", error);
            } finally {
                set((state) => ({
                    isLoaded: true,
                    systemLanguage,
                    resolvedLanguage: resolveLanguage(
                        state.language,
                        systemLanguage,
                    ),
                }));
                syncAppearance(get().theme);
            }
        })();

        return loadPromise;
    },

    setPreference: <K extends keyof Preferences>(
        key: K,
        value: Preferences[K],
    ) => {
        const prevResolvedLanguage = get().resolvedLanguage;
        let nextResolvedLanguage = prevResolvedLanguage;

        set((state) => {
            const updated = { ...state, [key]: value };
            if (key === "theme") {
                syncAppearance(value as ThemeMode);
            }
            if (key === "language") {
                nextResolvedLanguage = resolveLanguage(
                    value as string,
                    state.systemLanguage,
                );
                if (nextResolvedLanguage !== prevResolvedLanguage) {
                    useArticleCacheStore.getState().clearAllCache();
                }
            }

            const toPersist: Preferences = {
                onboarded: updated.onboarded,
                fontScale: updated.fontScale,
                openLinksInApp: updated.openLinksInApp,
                notificationPermission: updated.notificationPermission,
                theme: updated.theme,
                language: updated.language,
            };

            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist)).catch(
                (error) =>
                    console.warn("Failed to persist preferences:", error),
            );

            if (key === "language") {
                return {
                    language: value as string,
                    resolvedLanguage: nextResolvedLanguage,
                };
            }

            return { [key]: value };
        });

        if (
            key === "language" &&
            nextResolvedLanguage !== prevResolvedLanguage
        ) {
            rescheduleNotificationsForLanguage();
        }
    },

    syncSystemLanguage: () => {
        const nextSystemLanguage = getSystemLanguage();
        const { systemLanguage, language, resolvedLanguage } = get();
        if (nextSystemLanguage === systemLanguage) {
            return;
        }

        const nextResolvedLanguage = resolveLanguage(
            language,
            nextSystemLanguage,
        );
        const resolvedChanged = nextResolvedLanguage !== resolvedLanguage;

        if (resolvedChanged) {
            useArticleCacheStore.getState().clearAllCache();
        }

        set({
            systemLanguage: nextSystemLanguage,
            resolvedLanguage: nextResolvedLanguage,
        });

        if (resolvedChanged) {
            rescheduleNotificationsForLanguage();
        }
    },

    completeOnboarding: () => {
        get().setPreference("onboarded", true);
    },

    resetPreferences: async () => {
        const systemLanguage = getSystemLanguage();
        set({
            ...DEFAULTS,
            systemLanguage,
            resolvedLanguage: resolveLanguage(
                DEFAULTS.language,
                systemLanguage,
            ),
            isLoaded: true,
        });
        syncAppearance(DEFAULTS.theme);
        try {
            await AsyncStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            console.warn("Failed to reset preferences in storage:", error);
        }
    },
}));

// Kick off loading preferences immediately when module is imported
void usePreferencesStore.getState().loadPreferences();

// Convenience helpers
export const loadPreferences = () =>
    usePreferencesStore.getState().loadPreferences();

export const isPreferencesLoaded = () =>
    usePreferencesStore.getState().isLoaded;

export const getPreferences = () => usePreferencesStore.getState();

export const setPreference = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
) => usePreferencesStore.getState().setPreference(key, value);

export const completeOnboarding = () =>
    usePreferencesStore.getState().completeOnboarding();

export const syncSystemLanguage = () =>
    usePreferencesStore.getState().syncSystemLanguage();

// Backward compatibility alias for the hook
export const usePreferences = usePreferencesStore;
