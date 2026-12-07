import Header from "@/components/Header";
import { HeaderScrollProvider } from "@/components/HeaderScroll";
import Modal from "@/components/Modal";
import Toast from "@/components/Toast";
import useNetworkAlert from "@/hooks/useNetworkAlert";
import { useTheme } from "@/hooks/useTheme";
import {
    initializeNotifications,
    registerNotificationResponseListener,
    setRouterReady,
} from "@/services/notification";
import {
    loadPreferences,
    syncSystemLanguage,
    usePreferencesStore,
} from "@/stores/preferences.store";
import { BottomSheetProvider } from "@swmansion/react-native-bottom-sheet";
import { useLocales } from "expo-localization";
import { NavigationBar } from "expo-navigation-bar";
import * as QuickActions from "expo-quick-actions";
import { RouterAction, useQuickActionRouting } from "expo-quick-actions/router";
import { router, Stack, useRootNavigationState } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { AppState } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    useNetworkAlert();
    useQuickActionRouting();

    const { colors, isDark } = useTheme();
    const preferences = usePreferencesStore();
    const locales = useLocales();
    const rootNavigationState = useRootNavigationState();
    const isNavigationReady = Boolean(rootNavigationState?.key);

    useEffect(() => {
        void SystemUI.setBackgroundColorAsync(colors.background);
    }, [colors.background]);

    useEffect(() => {
        void loadPreferences();
    }, []);

    useEffect(() => {
        syncSystemLanguage();
    }, [locales]);

    useEffect(() => {
        const subscription = AppState.addEventListener(
            "change",
            (nextState) => {
                if (nextState === "active") {
                    syncSystemLanguage();
                }
            },
        );
        return () => subscription.remove();
    }, []);

    // Configure Android app shortcuts.
    useEffect(() => {
        QuickActions.setItems<RouterAction>([
            {
                id: "search",
                title: "Search",
                icon: "shortcut_search",
                params: {
                    href: "/(tabs)/search",
                },
            },
            {
                id: "flow",
                title: "Flow",
                icon: "shortcut_flow",
                params: {
                    href: "/(tabs)/flow",
                },
            },
            {
                id: "library",
                title: "Library",
                icon: "shortcut_library",
                params: {
                    href: "/(tabs)/library",
                },
            },
        ]).catch(console.error);
    }, []);

    useEffect(() => {
        if (!preferences.isLoaded) return;

        if (!preferences.onboarded) {
            router.replace("/onboarding");
        }

        void SplashScreen.hideAsync();
    }, [preferences.isLoaded, preferences.onboarded]);

    useEffect(() => {
        registerNotificationResponseListener();
        if (preferences.isLoaded && preferences.onboarded) {
            void initializeNotifications();
        }
    }, [preferences.isLoaded, preferences.onboarded]);

    useEffect(() => {
        if (isNavigationReady) {
            setRouterReady(true);
        }
    }, [isNavigationReady]);

    if (!preferences.isLoaded) {
        return null;
    }

    return (
        <BottomSheetProvider>
            <HeaderScrollProvider>
                <Modal />
                <Toast />
                <NavigationBar style={isDark ? "light" : "dark"} />

                <Stack
                    screenOptions={{
                        headerTransparent: true,
                        contentStyle: { backgroundColor: colors.background },
                        header: ({ options, back }) => {
                            const canGoBack = Boolean(back);
                            return (
                                <Header
                                    title={options.title ?? ""}
                                    canGoBack={canGoBack}
                                    rightComponent={
                                        options.headerRight?.({
                                            tintColor: "#fff",
                                            canGoBack,
                                        }) ?? null
                                    }
                                />
                            );
                        },
                        animation: "simple_push",
                    }}
                >
                    <Stack.Screen
                        name="(tabs)"
                        options={{ headerShown: false }}
                    />
                    <Stack.Screen name="onboarding" options={{ title: "" }} />
                    <Stack.Screen
                        name="article/[article]"
                        options={{ title: "" }}
                    />
                    <Stack.Screen
                        name="trending"
                        options={{ title: "Trending" }}
                    />
                    <Stack.Screen
                        name="news"
                        options={{ title: "In the News" }}
                    />
                    <Stack.Screen
                        name="did-you-know"
                        options={{ title: "Did You Know?" }}
                    />
                    <Stack.Screen
                        name="on-this-day"
                        options={{ title: "On This Day" }}
                    />
                    <Stack.Screen
                        name="history"
                        options={{ title: "History" }}
                    />
                    <Stack.Screen name="saved" options={{ title: "Saved" }} />
                    <Stack.Screen name="about" options={{ title: "About" }} />
                    <Stack.Screen
                        name="licenses"
                        options={{ title: "Licenses" }}
                    />
                </Stack>
            </HeaderScrollProvider>
        </BottomSheetProvider>
    );
}
