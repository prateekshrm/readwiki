import { useSolidHeader } from "@/components/HeaderScroll";
import Loader from "@/components/Loader";
import useTheme from "@/hooks/useTheme";
import { getPreferences } from "@/stores/preferences.store";
import { toast } from "@/stores/toast.store";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import {
    GestureDetector,
    GestureHandlerRootView,
    usePanGesture,
    usePinchGesture,
    useSimultaneousGestures,
    useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import RemixIcon from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const getWikipediaImagePageUrl = (imageUrl: string): string => {
    try {
        const parsed = new URL(imageUrl);
        if (!parsed.hostname.endsWith("wikimedia.org")) {
            return imageUrl;
        }

        const segments = parsed.pathname.split("/").filter(Boolean);
        // Expected: /wikipedia/<project>/thumb/<h1>/<h2>/<fileName>/<thumbName>
        // or /wikipedia/<project>/<h1>/<h2>/<fileName>
        const wikiIndex = segments.indexOf("wikipedia");
        if (wikiIndex === -1 || segments.length <= wikiIndex + 2) {
            return imageUrl;
        }

        const project = segments[wikiIndex + 1];
        const thumbIndex = segments.indexOf("thumb", wikiIndex + 2);
        const rawFileName =
            thumbIndex !== -1 && segments.length > thumbIndex + 3
                ? segments[thumbIndex + 3]
                : segments[segments.length - 1];

        if (!rawFileName) {
            return imageUrl;
        }

        const lang =
            project && project !== "commons"
                ? project
                : getPreferences().resolvedLanguage || "en";
        const fileName = encodeURIComponent(decodeURIComponent(rawFileName));

        return `https://${lang}.wikipedia.org/wiki/File:${fileName}`;
    } catch {
        return imageUrl;
    }
};

const HeaderRight = ({ image }: { image?: string }) => {
    const { colors } = useTheme();

    const openInBrowser = async () => {
        if (!image) return;
        try {
            await Linking.openURL(getWikipediaImagePageUrl(image));
        } catch (err) {
            console.log("Failed to open image in browser:", err);
            toast.error(
                "Couldn't Open Image",
                "Unable to open the image page on Wikipedia.",
            );
        }
    };

    const shareImage = async () => {
        if (!image) return;
        try {
            await Share.share({
                message: image,
                url: image,
            });
        } catch {
            // Dismissed share sheet
        }
    };

    return (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
                style={({ pressed }) => [
                    styles.headerRightButton,
                    { backgroundColor: colors.backgroundMuted },
                    pressed && styles.headerRightButtonPressed,
                ]}
                onPress={openInBrowser}
            >
                <RemixIcon
                    name="external-link-line"
                    size={20}
                    color={colors.text}
                    fallback={null}
                />
            </Pressable>
            <Pressable
                style={({ pressed }) => [
                    styles.headerRightButton,
                    { backgroundColor: colors.backgroundMuted },
                    pressed && styles.headerRightButtonPressed,
                ]}
                onPress={shareImage}
            >
                <RemixIcon
                    name="share-line"
                    size={20}
                    color={colors.text}
                    fallback={null}
                />
            </Pressable>
        </View>
    );
};

const ImageScreen = () => {
    const { image } = useLocalSearchParams<{
        image: string;
    }>();
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { colors } = useTheme();
    const [isLoading, setIsLoading] = useState(true);

    // Full-screen dark viewer, so keep the header's back button white.
    useSolidHeader();

    useEffect(() => {
        navigation.setOptions({
            headerRight: () => <HeaderRight image={image} />,
        });
    }, [navigation, image]);

    const scale = useSharedValue(1);
    const savedScale = useSharedValue(1);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const savedTranslateX = useSharedValue(0);
    const savedTranslateY = useSharedValue(0);

    const doubleTapGesture = useTapGesture({
        numberOfTaps: 2,
        onDeactivate: () => {
            if (scale.value > 1.2) {
                scale.value = withTiming(1);
                translateX.value = withTiming(0);
                translateY.value = withTiming(0);
            } else {
                scale.value = withTiming(2.5);
                translateX.value = withTiming(0);
                translateY.value = withTiming(0);
            }
        },
    });

    const pinchGesture = usePinchGesture({
        onActivate: () => {
            savedScale.value = scale.value;
            savedTranslateX.value = translateX.value;
            savedTranslateY.value = translateY.value;
        },
        onUpdate: (event) => {
            const nextScale = savedScale.value * event.scale;
            scale.value = Math.min(Math.max(nextScale, 1), 5);
        },
        onDeactivate: () => {
            if (scale.value <= 1) {
                scale.value = withTiming(1);
                translateX.value = withTiming(0);
                translateY.value = withTiming(0);
            } else if (scale.value > 5) {
                scale.value = withTiming(5);
            }
        },
    });

    const panGesture = usePanGesture({
        onActivate: () => {
            savedTranslateX.value = translateX.value;
            savedTranslateY.value = translateY.value;
        },
        onUpdate: (event) => {
            if (scale.value > 1) {
                translateX.value = savedTranslateX.value + event.translationX;
                translateY.value = savedTranslateY.value + event.translationY;
            }
        },
        onDeactivate: () => {
            if (scale.value <= 1) {
                translateX.value = withTiming(0);
                translateY.value = withTiming(0);
            }
        },
    });

    const composedGesture = useSimultaneousGestures(
        pinchGesture,
        panGesture,
        doubleTapGesture,
    );

    const imageAnimatedStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: translateX.value },
            { translateY: translateY.value },
            { scale: scale.value },
        ],
    }));

    const handleZoomIn = () => {
        const targetScale = Math.min(scale.value + 0.5, 5);
        scale.value = withTiming(targetScale);
        if (targetScale === 1) {
            translateX.value = withTiming(0);
            translateY.value = withTiming(0);
        }
    };

    const handleZoomOut = () => {
        const targetScale = Math.max(scale.value - 0.5, 1);
        scale.value = withTiming(targetScale);
        if (targetScale === 1) {
            translateX.value = withTiming(0);
            translateY.value = withTiming(0);
        }
    };

    const handleResetZoom = () => {
        scale.value = withTiming(1);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
    };

    return (
        <GestureHandlerRootView style={styles.container}>
            <StatusBar style="light" />
            <ExpoImage
                source={image}
                style={styles.backgroundImage}
                contentFit="cover"
                blurRadius={30}
            />
            <View style={styles.overlay} />
            <View style={styles.imageContainer}>
                {isLoading && (
                    <View style={styles.loaderContainer} pointerEvents="none">
                        <Loader />
                    </View>
                )}
                <GestureDetector gesture={composedGesture}>
                    <Animated.View
                        style={[styles.imageWrapper, imageAnimatedStyle]}
                    >
                        <ExpoImage
                            source={image}
                            style={styles.mainImage}
                            contentFit="contain"
                            transition={200}
                            onLoadEnd={() => setIsLoading(false)}
                        />
                    </Animated.View>
                </GestureDetector>
            </View>

            <View
                pointerEvents="box-none"
                style={[
                    styles.controlsWrapper,
                    {
                        paddingBottom: Math.max(insets.bottom + 16, 24),
                    },
                ]}
            >
                <View
                    pointerEvents="none"
                    style={[
                        styles.bottomInsetBackdrop,
                        { height: insets.bottom },
                    ]}
                />
                <LinearGradient
                    pointerEvents="none"
                    colors={["transparent", "rgba(0, 0, 0, 0.5)"]}
                    style={[
                        styles.bottomGradient,
                        {
                            height: "100%",
                            bottom: insets.bottom,
                        },
                    ]}
                />
                <View
                    style={[
                        styles.controlsContainer,
                        {
                            backgroundColor: colors.backgroundMuted,
                        },
                    ]}
                >
                    <Pressable
                        style={({ pressed }) => [
                            styles.controlButton,
                            pressed && styles.controlButtonPressed,
                        ]}
                        onPress={handleZoomOut}
                    >
                        <RemixIcon
                            name="zoom-out-line"
                            size={22}
                            color={colors.text}
                            fallback={null}
                        />
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.controlButton,
                            pressed && styles.controlButtonPressed,
                        ]}
                        onPress={handleResetZoom}
                    >
                        <RemixIcon
                            name="restart-line"
                            size={20}
                            color={colors.text}
                            fallback={null}
                        />
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.controlButton,
                            pressed && styles.controlButtonPressed,
                        ]}
                        onPress={handleZoomIn}
                    >
                        <RemixIcon
                            name="zoom-in-line"
                            size={22}
                            color={colors.text}
                            fallback={null}
                        />
                    </Pressable>
                </View>
            </View>
        </GestureHandlerRootView>
    );
};

export default ImageScreen;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#000",
    },

    backgroundImage: {
        ...StyleSheet.absoluteFill,
    },

    overlay: {
        ...StyleSheet.absoluteFill,
        backgroundColor: "rgba(0,0,0,0.75)",
    },

    imageContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
    },

    imageWrapper: {
        width: "100%",
        height: "100%",
        justifyContent: "center",
        alignItems: "center",
    },

    loaderContainer: {
        ...StyleSheet.absoluteFill,
        justifyContent: "center",
        alignItems: "center",
        zIndex: 1,
    },

    mainImage: {
        width: "100%",
        height: "80%",
    },

    headerRightButton: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 100,
    },

    headerRightButtonPressed: {
        opacity: 0.8,
        transform: [{ scale: 0.98 }],
    },

    controlsWrapper: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: "center",
        paddingTop: 32,
        zIndex: 10,
    },

    bottomInsetBackdrop: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "black",
    },

    bottomGradient: {
        position: "absolute",
        left: 0,
        right: 0,
    },

    controlsContainer: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
        gap: 20,
    },

    controlButton: {
        padding: 4,
        alignItems: "center",
        justifyContent: "center",
    },

    controlButtonPressed: {
        opacity: 0.7,
        transform: [{ scale: 0.92 }],
    },
});
