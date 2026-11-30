import { ExpoConfig } from "expo/config";

export default (): ExpoConfig => {
    const profile = process.env.EAS_BUILD_PROFILE;

    const isDevelopment = profile === "development";
    const isPreview = profile === "preview";

    return {
        name: isDevelopment
            ? "ReadWiki (Dev)"
            : isPreview
              ? "ReadWiki (Preview)"
              : "ReadWiki",

        slug: "ReadWiki",
        version: "2.0.0",
        orientation: "portrait",

        icon: "./assets/images/icon.png",

        scheme: "readwiki",
        userInterfaceStyle: "automatic",

        ios: {
            icon: "./assets/expo.icon",
        },

        android: {
            adaptiveIcon: {
                backgroundColor: "#191919",
                foregroundImage: "./assets/images/android-icon-foreground.png",
                backgroundImage: "./assets/images/android-icon-background.png",
                monochromeImage: "./assets/images/android-icon-monochrome.png",
            },
            predictiveBackGestureEnabled: false,
            package: isDevelopment
                ? "com.pratksharma.readwiki.dev"
                : isPreview
                  ? "com.pratksharma.readwiki.preview"
                  : "com.pratksharma.readwiki",
        },

        web: {
            output: "static",
            favicon: "./assets/images/favicon.png",
        },

        plugins: [
            "expo-router",
            [
                "expo-splash-screen",
                {
                    backgroundColor: "#f2f3e4",
                    image: "./assets/images/splash-icon.png",
                    imageWidth: 76,
                    dark: {
                        image: "./assets/images/splash-icon.png",
                        backgroundColor: "#161614",
                    },
                },
            ],
            "expo-image",
            [
                "expo-notifications",
                {
                    icon: "./assets/images/notification-icon.png",
                },
            ],
            "expo-sqlite",
            [
                "expo-build-properties",
                {
                    android: {
                        enableMinifyInReleaseBuilds: true,
                        enableShrinkResourcesInReleaseBuilds: true,
                    },
                },
            ],
            "expo-localization",
            "expo-widgets",
            "expo-audio",
            "expo-status-bar",
            "expo-navigation-bar",
            [
                "expo-font",
                {
                    fonts: [
                        "./assets/fonts/DMSans-Regular.ttf",
                        "./assets/fonts/DMSans-Medium.ttf",
                        "./assets/fonts/DMSans-SemiBold.ttf",
                        "./assets/fonts/DMSans-Bold.ttf",
                        "./assets/fonts/Fraunces-Variable.ttf",
                        "./assets/fonts/Fraunces-Variable-Italic.ttf",
                    ],
                },
            ],
            "./plugins/withShortcutKeep",
            "react-native-legal",
            [
                "expo-quick-actions",
                {
                    androidIcons: {
                        shortcut_search: {
                            foregroundImage: "./assets/shortcuts/search.png",
                            backgroundColor: "#191919",
                        },
                        shortcut_flow: {
                            foregroundImage: "./assets/shortcuts/flow.png",
                            backgroundColor: "#191919",
                        },
                        shortcut_library: {
                            foregroundImage: "./assets/shortcuts/library.png",
                            backgroundColor: "#191919",
                        },
                    },
                },
            ],
        ],

        experiments: {
            typedRoutes: true,
            reactCompiler: true,
        },

        extra: {
            router: {},
            eas: {
                projectId: "9dc82086-93fc-4f6c-babd-7f4ce00ca7f9",
            },
        },
    };
};
