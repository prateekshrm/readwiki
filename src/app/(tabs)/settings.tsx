import { useScreenScroll } from "@/components/HeaderScroll";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { TextSizeSwitcher } from "@/components/TextSizeSwitcher";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import languagesData from "@/data/languages.json";
import { useTheme } from "@/hooks/useTheme";
import {
    getNotificationPermissionStatus,
    scheduleTomorrowFeaturedNotification,
    sendTestNotification,
} from "@/services/notification";
import { type WikipediaLanguage } from "@/services/wikipedia";
import { clearHistory, useHistory } from "@/stores/articleHistory.store";
import { useLayoutStore } from "@/stores/layout.store";
import { useModalStore } from "@/stores/modal.store";
import { setPreference, usePreferencesStore } from "@/stores/preferences.store";
import {
    clearSavedArticles,
    useSavedArticles,
} from "@/stores/savedArticles.store";
import { toast } from "@/stores/toast.store";
import { router, useScrollToTop } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    AppState,
    Linking,
    Pressable,
    ScrollViewInstance,
    Share,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";
import RemixIcon, { IconName } from "react-native-remix-icon";

// Types

type SettingsItem =
    | {
          type: "theme";
          title: string;
          description: string;
          icon: IconName;
      }
    | {
          type: "language";
          title: string;
          description: string;
          icon: IconName;
      }
    | {
          type: "textSize";
          title: string;
          description: string;
          icon: IconName;
      }
    | {
          type: "navigation";
          title: string;
          description: string;
          icon: IconName;
          onPress: () => void;
          disabled?: boolean;
          rightIcon?: IconName;
          rightIconColor?: string;
      };

type SettingsSection = {
    title: string;
    items: SettingsItem[];
};

export const ThemeSettingItem = ({
    style,
}: {
    style?: StyleProp<ViewStyle>;
}) => {
    const { colors, colorScheme } = useTheme();
    const theme = usePreferencesStore((state) => state.theme);
    const styles = useMemo(() => createStyles(colors), [colors]);

    const description =
        theme === "system"
            ? `System (${colorScheme === "dark" ? "Dark" : "Light"})`
            : theme === "dark"
              ? "Dark"
              : "Light";

    return (
        <View style={[styles.setting, style]}>
            <View style={styles.settingLeftContainer}>
                <View style={styles.settingIconContainer}>
                    <RemixIcon
                        name="palette-line"
                        size={20}
                        color={colors.accent}
                        fallback={null}
                    />
                </View>

                <View style={styles.settingTextWrapper}>
                    <Text style={styles.settingTitle}>Theme</Text>
                    <Text style={styles.settingDescription}>{description}</Text>
                </View>
            </View>

            <ThemeSwitcher />
        </View>
    );
};

export const LanguageSettingItem = ({
    style,
}: {
    style?: StyleProp<ViewStyle>;
}) => {
    const { colors } = useTheme();
    const resolvedLanguage = usePreferencesStore(
        (state) => state.resolvedLanguage,
    );
    const styles = useMemo(() => createStyles(colors), [colors]);

    const currentLang = useMemo(
        () =>
            (languagesData as WikipediaLanguage[]).find(
                (item) => item.code === resolvedLanguage,
            ),
        [resolvedLanguage],
    );

    const description = currentLang
        ? currentLang.name === currentLang.nativeName
            ? currentLang.name
            : `${currentLang.name} (${currentLang.nativeName})`
        : resolvedLanguage.toUpperCase();

    return (
        <View style={[styles.setting, style]}>
            <View style={styles.settingLeftContainer}>
                <View style={styles.settingIconContainer}>
                    <RemixIcon
                        name="global-line"
                        size={20}
                        color={colors.accent}
                        fallback={null}
                    />
                </View>

                <View style={styles.settingTextWrapper}>
                    <Text style={styles.settingTitle}>Wikipedia Language</Text>
                    <Text style={styles.settingDescription} numberOfLines={1}>
                        {description}
                    </Text>
                </View>
            </View>

            <LanguageSwitcher />
        </View>
    );
};

export const TextSizeSettingItem = ({
    showPreview = true,
    style,
}: {
    showPreview?: boolean;
    style?: StyleProp<ViewStyle>;
}) => {
    const { colors } = useTheme();
    const fontScale = usePreferencesStore((state) => state.fontScale);
    const styles = useMemo(() => createStyles(colors), [colors]);

    return (
        <View style={[styles.textSizeSetting, style]}>
            {/* Same header layout as other settings */}
            <View style={styles.textSizeHeader}>
                <View style={styles.settingIconContainer}>
                    <RemixIcon
                        name="font-size"
                        size={20}
                        color={colors.accent}
                        fallback={null}
                    />
                </View>

                <View style={styles.settingTextWrapper}>
                    <Text style={styles.settingTitle}>Text Size</Text>
                    <Text style={styles.settingDescription}>
                        Adjust how large article text appears.
                    </Text>
                </View>
            </View>

            {/* Text size options */}
            <View
                style={[
                    styles.textSizeSwitcherWrapper,
                    !showPreview && { marginBottom: 0 },
                ]}
            >
                <TextSizeSwitcher />
            </View>

            {/* Preview */}
            {showPreview && (
                <View style={styles.preview}>
                    <Text
                        style={[
                            fraunces,
                            styles.headingPreview,
                            {
                                fontSize: 28 * fontScale,
                            },
                        ]}
                    >
                        Preview Heading
                    </Text>

                    <Text
                        style={[
                            styles.paragraphPreview,
                            {
                                fontSize: 16 * fontScale,
                                lineHeight: 26 * fontScale,
                            },
                        ]}
                    >
                        This is a preview text showing how article content
                        appears with your selected font size.
                    </Text>
                </View>
            )}
        </View>
    );
};

const Settings = () => {
    const { showModal } = useModalStore();

    const { colors, colorScheme } = useTheme();
    const preferences = usePreferencesStore();
    const savedArticles = useSavedArticles();
    const history = useHistory();
    const onScroll = useScreenScroll();

    const styles = useMemo(() => createStyles(colors), [colors]);

    const tabBarHeight = useLayoutStore((state) => state.tabBarHeight);
    const headerHeight = useLayoutStore((state) => state.headerHeight);

    const scrollViewRef = useRef<ScrollViewInstance>(null);
    useScrollToTop(scrollViewRef);

    const [permissionStatus, setPermissionStatus] = useState<
        "granted" | "denied" | "undetermined" | "unsupported" | "loading"
    >("loading");

    const [sendingTest, setSendingTest] = useState(false);

    // Notifications

    const checkPermission = async () => {
        const status = await getNotificationPermissionStatus();
        setPermissionStatus(status);

        if (status !== "unsupported") {
            const isGranted = status === "granted";

            setPreference(
                "notificationPermission",
                isGranted ? "granted" : "denied",
            );

            if (isGranted) {
                await scheduleTomorrowFeaturedNotification();
            }
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            void checkPermission();
        }, 0);

        const subscription = AppState.addEventListener(
            "change",
            (nextAppState) => {
                if (nextAppState === "active") {
                    void checkPermission();
                }
            },
        );

        return () => {
            clearTimeout(timer);
            subscription.remove();
        };
    }, []);

    const handleOpenNotificationSettings = () => {
        if (permissionStatus === "unsupported") return;

        void Linking.openSettings();
    };

    const handleTestNotification = async () => {
        if (sendingTest) return;

        setSendingTest(true);

        try {
            const result = await sendTestNotification();

            if (!result.success && permissionStatus === "denied") {
                showModal({
                    title: "Notification Permission Required",
                    message: result.message,
                    confirmButton: {
                        label: "Open Settings",
                        onPress: () => {
                            void Linking.openSettings();
                        },
                    },
                    dismissButton: { label: "Cancel" },
                });
            } else {
                showModal({
                    title: result.success ? "Test Notification" : "Notice",
                    message: result.message,
                    confirmButton: {
                        label: "OK",
                    },
                });
            }

            void checkPermission();
        } finally {
            setSendingTest(false);
        }
    };

    const getPermissionsettingDescription = () => {
        if (permissionStatus === "unsupported") {
            return "Not supported on this device";
        }

        if (permissionStatus === "granted") {
            return "Notifications enabled";
        }

        return "Notifications disabled";
    };

    // Library

    const confirmClearSaved = () => {
        if (savedArticles.length === 0) return;

        showModal({
            title: "Clear Saved Articles",
            message:
                savedArticles.length > 1
                    ? `Remove all ${savedArticles.length} saved articles? This cannot be undone.`
                    : `Remove ${savedArticles.length} saved article? This cannot be undone.`,
            confirmButton: {
                label: "Clear",
                variant: "destructive",
                onPress: clearSavedArticles,
            },
            dismissButton: { label: "Cancel" },
        });
    };

    const confirmClearHistory = () => {
        if (history.length === 0) return;

        showModal({
            title: "Clear History",
            message:
                history.length > 1
                    ? `Remove all ${history.length} articles from history? This cannot be undone.`
                    : `Remove ${history.length} article from history? This cannot be undone.`,
            confirmButton: {
                label: "Clear",
                variant: "destructive",
                onPress: clearHistory,
            },
            dismissButton: { label: "Cancel" },
        });
    };

    // Support

    const APP_URL =
        "https://play.google.com/store/apps/details?id=com.pratksharma.readwiki";

    const handleRateApp = () => {
        void Linking.openURL(APP_URL);
    };

    const handleShareApp = async () => {
        try {
            await Share.share({
                message: `Discover ReadWiki – explore interesting articles and learn something new every day!\n\nDownload ReadWiki: ${APP_URL}`,
            });
        } catch (error) {
            console.error("Failed to share app:", error);
            toast.error("Share Failed", "Unable to open the share sheet.");
        }
    };

    const handleContactSupport = (type: "problem" | "feedback") => {
        const subject =
            type === "problem"
                ? "ReadWiki - Report a Problem"
                : "ReadWiki - Feedback";

        const url = `mailto:hello.pratk@gmail.com?subject=${encodeURIComponent(subject)}`;

        void Linking.openURL(url).catch(() => {
            showModal({
                title: "Unable to Open Email",
                message: "Please email us at hello.pratk@gmail.com",
                confirmButton: {
                    label: "OK",
                },
            });
        });
    };

    // Settings configuration

    const settingsSections: SettingsSection[] = [
        {
            title: "Appearance",
            items: [
                {
                    type: "theme",
                    title: "Theme",
                    description:
                        preferences.theme === "system"
                            ? `System (${colorScheme === "dark" ? "Dark" : "Light"})`
                            : preferences.theme === "dark"
                              ? "Dark"
                              : "Light",
                    icon: "palette-line",
                },
            ],
        },
        {
            title: "Language",
            items: [
                {
                    type: "language",
                    title: "Wikipedia Language",
                    description: "Select Wikipedia edition language.",
                    icon: "global-line",
                },
            ],
        },
        {
            title: "Reading",
            items: [
                {
                    type: "textSize",
                    title: "Text Size",
                    description: "Adjust how large article text appears.",
                    icon: "font-size",
                },
            ],
        },
        {
            title: "Notifications",
            items: [
                {
                    type: "navigation",
                    title: "Notification Permission",
                    description: getPermissionsettingDescription(),
                    icon:
                        permissionStatus === "granted"
                            ? "notification-4-line"
                            : "notification-off-line",
                    onPress: handleOpenNotificationSettings,
                    disabled: permissionStatus === "unsupported",
                    rightIcon:
                        permissionStatus === "granted"
                            ? "checkbox-circle-fill"
                            : permissionStatus === "unsupported"
                              ? undefined
                              : "arrow-right-s-line",
                    rightIconColor:
                        permissionStatus === "granted"
                            ? colors.accent
                            : colors.textSecondary,
                },
                {
                    type: "navigation",
                    title: "Send Test Notification",
                    description:
                        permissionStatus === "unsupported"
                            ? "Not supported on this device"
                            : "Trigger a test notification in 2 seconds",
                    icon: "notification-badge-line",
                    onPress: handleTestNotification,
                    disabled: sendingTest || permissionStatus === "unsupported",
                },
            ],
        },
        {
            title: "Library",
            items: [
                {
                    type: "navigation",
                    title: "Clear Saved Articles",
                    description:
                        savedArticles.length === 0
                            ? "No saved articles"
                            : savedArticles.length === 1
                              ? `${savedArticles.length} article`
                              : `${savedArticles.length} articles`,
                    icon: "delete-bin-line",
                    onPress: confirmClearSaved,
                    disabled: savedArticles.length === 0,
                },
                {
                    type: "navigation",
                    title: "Clear History",
                    description:
                        history.length === 0
                            ? "No reading history"
                            : history.length === 1
                              ? `${history.length} article`
                              : `${history.length} articles`,
                    icon: "delete-bin-line",
                    onPress: confirmClearHistory,
                    disabled: history.length === 0,
                },
            ],
        },
        {
            title: "Support",
            items: [
                {
                    type: "navigation",
                    title: "Rate ReadWiki",
                    description: "Enjoying the app? Leave us a rating",
                    icon: "star-smile-line",
                    onPress: handleRateApp,
                },
                {
                    type: "navigation",
                    title: "Share the app",
                    description: "Tell your friends about ReadWiki",
                    icon: "share-line",
                    onPress: handleShareApp,
                },
                {
                    type: "navigation",
                    title: "Report a Problem",
                    description: "Let us know if something isn't working",
                    icon: "bug-line",
                    onPress: () => handleContactSupport("problem"),
                },
                {
                    type: "navigation",
                    title: "Send Feedback",
                    description: "Suggest improvements to ReadWiki",
                    icon: "feedback-line",
                    onPress: () => handleContactSupport("feedback"),
                },
            ],
        },
        {
            title: "General",
            items: [
                {
                    type: "navigation",
                    title: "Onboarding",
                    description: "View the welcome screen again",
                    icon: "compass-3-line",
                    rightIcon: "arrow-right-s-line",
                    onPress: () => router.navigate("/onboarding"),
                },
                {
                    type: "navigation",
                    title: "About",
                    description: "Learn more about ReadWiki",
                    icon: "information-line",
                    rightIcon: "arrow-right-s-line",
                    onPress: () => router.navigate("/about"),
                },
            ],
        },
    ];

    // Render settings

    const renderSettingItem = (item: SettingsItem) => {
        switch (item.type) {
            case "theme":
                return <ThemeSettingItem key={item.title} />;

            case "language":
                return <LanguageSettingItem key={item.title} />;

            case "textSize":
                return <TextSizeSettingItem key={item.title} />;

            case "navigation":
                return (
                    <Pressable
                        key={item.title}
                        style={({ pressed }) => [
                            styles.setting,
                            item.disabled && styles.settingDisabled,
                            pressed && styles.settingPressed,
                        ]}
                        onPress={item.onPress}
                        disabled={item.disabled}
                    >
                        <View style={styles.settingLeftContainer}>
                            <View style={styles.settingIconContainer}>
                                <RemixIcon
                                    name={item.icon}
                                    size={20}
                                    color={colors.accent}
                                    fallback={null}
                                />
                            </View>

                            <View style={styles.settingTextWrapper}>
                                <Text style={styles.settingTitle}>
                                    {item.title}
                                </Text>

                                <Text style={styles.settingDescription}>
                                    {item.description}
                                </Text>
                            </View>
                        </View>

                        {item.rightIcon && (
                            <RemixIcon
                                name={item.rightIcon}
                                size={20}
                                color={
                                    item.rightIconColor ?? colors.textSecondary
                                }
                                fallback={null}
                            />
                        )}
                    </Pressable>
                );
        }
    };

    return (
        <Animated.ScrollView
            ref={scrollViewRef}
            style={styles.container}
            contentContainerStyle={[
                styles.content,
                {
                    paddingTop: headerHeight + 16,
                    paddingBottom: tabBarHeight + 16,
                },
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
        >
            {settingsSections.map((section) => (
                <View key={section.title} style={styles.section}>
                    <Text style={styles.sectionTitle}>{section.title}</Text>

                    <View style={styles.sectionContent}>
                        {section.items.map(renderSettingItem)}
                    </View>
                </View>
            ))}
        </Animated.ScrollView>
    );
};

export default Settings;

// Styles

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.background,
        },
        content: {
            paddingHorizontal: 16,
            gap: 20,
        },
        section: {
            gap: 12,
        },
        sectionTitle: {
            fontSize: 14,
            fontFamily: "DMSans-SemiBold",
            color: colors.textSecondary,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginLeft: 4,
        },
        sectionContent: {
            gap: 8,
        },
        textSizeSetting: {
            padding: 12,
            borderRadius: 20,
            backgroundColor: colors.surface,
        },
        textSizeHeader: {
            flexDirection: "row",
            alignItems: "center",
        },
        preview: {},
        headingPreview: {
            color: colors.text,
            marginBottom: 8,
        },
        paragraphPreview: {
            fontFamily: "DMSans-Regular",
            color: colors.text,
        },
        textSizeSwitcherWrapper: {
            marginVertical: 12,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.backgroundMuted,
        },
        setting: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 12,
            borderRadius: 999,
            backgroundColor: colors.surface,
        },
        settingPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        settingDisabled: {
            opacity: 0.6,
        },
        settingLeftContainer: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
        },
        settingIconContainer: {
            width: 48,
            height: 36,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.backgroundMuted,
            marginRight: 12,
        },
        settingTextWrapper: {
            flex: 1,
        },
        settingTitle: {
            fontSize: 16,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        settingDescription: {
            fontSize: 13,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
    });
