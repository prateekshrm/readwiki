import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Href, router } from "expo-router";
import { Platform } from "react-native";

import { getPreferences, setPreference } from "@/stores/preferences.store";
import { getTomorrowFeaturedArticleTitle } from "./wikipedia";

const FEATURED_NOTIFICATION_DATE_KEY = "featuredNotificationDate";
const FEATURED_NOTIFICATION_ID = "featured-article";

try {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
} catch (error) {
    console.warn("Failed to set notification handler:", error);
}

export const getLocalYYYYMMDD = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

export const getTomorrow9AM = (): Date => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return tomorrow;
};

export const getNotificationPermissionStatus = async (): Promise<
    Notifications.PermissionStatus | "unsupported"
> => {
    try {
        const { status } = await Notifications.getPermissionsAsync();
        return status;
    } catch (error) {
        console.warn("Failed to get notification permissions:", error);
        return "unsupported";
    }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
    try {
        if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync("default", {
                name: "Default",
                importance: Notifications.AndroidImportance.HIGH,
            });
        }

        const { status: existingStatus } =
            await Notifications.getPermissionsAsync();

        let finalStatus = existingStatus;

        if (existingStatus !== Notifications.PermissionStatus.GRANTED) {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }

        if (finalStatus !== Notifications.PermissionStatus.GRANTED) {
            return false;
        }

        return true;
    } catch (error) {
        console.warn("Failed to request notification permission:", error);
        return false;
    }
};

let schedulePromise: Promise<void> | null = null;

const getNonTestScheduledNotifications = async (): Promise<
    Notifications.NotificationRequest[]
> => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.filter((req) => req.content?.data?.type !== "test");
};

const cancelNotificationIds = async (identifiers: string[]) => {
    await Promise.allSettled(
        identifiers.map((id) =>
            Notifications.cancelScheduledNotificationAsync(id),
        ),
    );
};

export const scheduleTomorrowFeaturedNotification = async () => {
    if (schedulePromise) {
        return schedulePromise;
    }

    schedulePromise = (async () => {
        try {
            const status = await getNotificationPermissionStatus();
            if (status !== Notifications.PermissionStatus.GRANTED) {
                return;
            }

            const tomorrowDate = getTomorrow9AM();
            const tomorrowStr = getLocalYYYYMMDD(tomorrowDate);

            const storedDate = await AsyncStorage.getItem(
                FEATURED_NOTIFICATION_DATE_KEY,
            );

            const nonTestScheduled = await getNonTestScheduledNotifications();

            // Case 2: Stored date is tomorrow -> ensure no orphaned duplicates exist
            if (storedDate === tomorrowStr) {
                const duplicates = nonTestScheduled
                    .filter(
                        (req) => req.identifier !== FEATURED_NOTIFICATION_ID,
                    )
                    .map((req) => req.identifier);

                if (duplicates.length > 0) {
                    await cancelNotificationIds(duplicates);
                }

                const hasCurrent = nonTestScheduled.some(
                    (req) => req.identifier === FEATURED_NOTIFICATION_ID,
                );
                if (hasCurrent) {
                    console.log(
                        "Tomorrow's featured article notification is already scheduled.",
                    );
                    return;
                }
            }

            // Cancel all existing non-test scheduled notifications to prevent
            // orphaned or duplicate daily notifications from older builds
            const idsToCancel = new Set(
                nonTestScheduled.map((req) => req.identifier),
            );
            idsToCancel.add(FEATURED_NOTIFICATION_ID);
            await cancelNotificationIds(Array.from(idsToCancel));

            const title = await getTomorrowFeaturedArticleTitle();

            if (!title) {
                console.log(
                    "No tomorrow featured article title received from API.",
                );
                return;
            }

            await Notifications.scheduleNotificationAsync({
                identifier: FEATURED_NOTIFICATION_ID,
                content: {
                    title: title,
                    body: "Tap to read today's featured article.",
                    data: {
                        type: "featured-article",
                        href: `/article/${encodeURIComponent(title)}`,
                    },
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: tomorrowDate,
                },
            });

            await AsyncStorage.setItem(
                FEATURED_NOTIFICATION_DATE_KEY,
                tomorrowStr,
            );
            console.log(
                `Scheduled notification for tomorrow (${tomorrowStr} 9:00 AM) with title: ${title}`,
            );
        } catch (error) {
            console.warn(
                "Failed to schedule tomorrow featured notification:",
                error,
            );
        } finally {
            schedulePromise = null;
        }
    })();

    return schedulePromise;
};

let isInitializing = false;

export const initializeNotifications = async () => {
    if (isInitializing) {
        return;
    }
    isInitializing = true;

    try {
        const prefs = getPreferences();

        if (!prefs.onboarded) {
            return;
        }

        if (prefs.notificationPermission === null) {
            // First time opening app (after onboarding): ask for permission
            const hasPermission = await requestNotificationPermission();
            setPreference(
                "notificationPermission",
                hasPermission ? "granted" : "denied",
            );
            if (hasPermission) {
                await scheduleTomorrowFeaturedNotification();
            }
        } else {
            // Check OS status and schedule if granted
            const status = await getNotificationPermissionStatus();
            if (status !== "unsupported") {
                const isGranted =
                    status === Notifications.PermissionStatus.GRANTED;
                setPreference(
                    "notificationPermission",
                    isGranted ? "granted" : "denied",
                );
                if (isGranted) {
                    await scheduleTomorrowFeaturedNotification();
                }
            }
        }
    } catch (error) {
        console.warn("Failed to initialize notifications:", error);
    } finally {
        isInitializing = false;
    }
};

// --- Cold-start & notification tap response navigation manager ---
let pendingHref: Href | null = null;
let isRouterReady = false;
const handledResponseIdentifiers = new Set<string>();
let isListenerRegistered = false;

const processPendingNavigation = () => {
    if (isRouterReady && pendingHref) {
        const targetHref = pendingHref;
        pendingHref = null; // Clear first to prevent duplicate navigation
        router.navigate(targetHref);
    }
};

export const setRouterReady = (ready: boolean) => {
    isRouterReady = ready;
    if (ready) {
        processPendingNavigation();
    }
};

export const handleNotificationResponse = (
    response: Notifications.NotificationResponse | null,
) => {
    if (!response?.notification) return;

    const identifier = response.notification.request.identifier;
    if (handledResponseIdentifiers.has(identifier)) {
        return;
    }

    const data = response.notification.request.content.data;
    if (
        data &&
        data.type === "featured-article" &&
        typeof data.href === "string"
    ) {
        handledResponseIdentifiers.add(identifier);
        pendingHref = data.href as Href;
        try {
            Notifications.clearLastNotificationResponse();
        } catch {
            // Ignore if clearing last response is unsupported
        }
        processPendingNavigation();
    }
};

export const registerNotificationResponseListener = () => {
    if (isListenerRegistered) return;
    isListenerRegistered = true;

    try {
        Notifications.addNotificationResponseReceivedListener((response) => {
            handleNotificationResponse(response);
        });

        const lastResponse = Notifications.getLastNotificationResponse();
        if (lastResponse) {
            handleNotificationResponse(lastResponse);
        }
    } catch (error) {
        console.warn(
            "Failed to register notification response listener:",
            error,
        );
    }
};

export const sendTestNotification = async (): Promise<{
    success: boolean;
    message: string;
}> => {
    try {
        const status = await getNotificationPermissionStatus();
        const isGranted = status === Notifications.PermissionStatus.GRANTED;
        setPreference(
            "notificationPermission",
            isGranted ? "granted" : "denied",
        );

        if (!isGranted) {
            return {
                success: false,
                message:
                    "Notification permission is not granted. Please enable notifications in your device settings.",
            };
        }

        await Notifications.scheduleNotificationAsync({
            content: {
                title: "Test Notification",
                body: "This is a test notification from ReadWiki!",
                data: { type: "test" },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds: 2,
            },
        });

        return {
            success: true,
            message:
                "Test notification scheduled! It will appear in 2 seconds.",
        };
    } catch (error: any) {
        console.warn("Error sending test notification:", error);
        return {
            success: false,
            message: `Failed to send test notification: ${error?.message || "Unknown error"}`,
        };
    }
};

export const cancelAllNotifications = async () => {
    try {
        await Notifications.cancelAllScheduledNotificationsAsync();
        await AsyncStorage.removeItem(FEATURED_NOTIFICATION_DATE_KEY);
    } catch (error) {
        console.warn("Failed to cancel notifications:", error);
    }
};

let reschedulePromise: Promise<void> | null = null;

export const rescheduleTomorrowFeaturedNotification = async () => {
    const run = async () => {
        if (schedulePromise) {
            try {
                await schedulePromise;
            } catch {
                // Ignore errors from previous scheduling attempt
            }
        }
        await cancelAllNotifications();
        await scheduleTomorrowFeaturedNotification();
    };

    const nextPromise = (reschedulePromise ?? Promise.resolve())
        .catch(() => {})
        .then(run);
    reschedulePromise = nextPromise;

    try {
        await nextPromise;
    } finally {
        if (reschedulePromise === nextPromise) {
            reschedulePromise = null;
        }
    }
};
