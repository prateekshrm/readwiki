import { useScreenScroll } from "@/components/HeaderScroll";
import Loader from "@/components/Loader";
import NoInternetView from "@/components/NoInternetView";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import { useTheme } from "@/hooks/useTheme";
import { useLayoutStore } from "@/stores/layout.store";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import * as Linking from "expo-linking";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { Library, ReactNativeLegal } from "react-native-legal";
import RemixIcon from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Formats a concise subtitle combining library version and license names.
 */
function getLibrarySubtitle(library: Library): string {
    const licenseNames = library.licenses
        .map((license) => license.name?.trim())
        .filter((name): name is string => Boolean(name));

    const uniqueLicenses = Array.from(new Set(licenseNames));
    const parts: string[] = [];

    if (library.version) {
        parts.push(`v${library.version}`);
    }
    if (uniqueLicenses.length > 0) {
        parts.push(uniqueLicenses.join(", "));
    } else if (library.licenses.length > 0) {
        parts.push(
            library.licenses.length === 1
                ? "1 license"
                : `${library.licenses.length} licenses`,
        );
    }

    return parts.join(" • ") || "Open source license";
}

export default function Licenses() {
    const insets = useSafeAreaInsets();
    const onScroll = useScreenScroll();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const headerHeight = useLayoutStore((state) => state.headerHeight);

    const [libraries, setLibraries] = useState<Library[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedLibrary, setSelectedLibrary] = useState<Library | null>(
        null,
    );
    const [sheetIndex, setSheetIndex] = useState(0);

    const fetchLibraries = useCallback(async () => {
        const result = await ReactNativeLegal.getLibrariesAsync();
        return [...(result?.data ?? [])].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
        );
    }, []);

    const loadLibraries = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const sorted = await fetchLibraries();
            setLibraries(sorted);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load open source licenses.",
            );
        } finally {
            setLoading(false);
        }
    }, [fetchLibraries]);

    useEffect(() => {
        let cancelled = false;

        fetchLibraries()
            .then((sorted) => {
                if (!cancelled) {
                    setLibraries(sorted);
                    setError(null);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load open source licenses.",
                    );
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [fetchLibraries]);

    const handleOpenLibrary = useCallback((library: Library) => {
        setSelectedLibrary(library);
        setSheetIndex(1);
    }, []);

    const handleCloseSheet = useCallback(() => {
        setSheetIndex(0);
    }, []);

    const handleSheetIndexChange = useCallback((index: number) => {
        setSheetIndex(index);
        if (index === 0) {
            setSelectedLibrary(null);
        }
    }, []);

    if (loading) {
        return (
            <View style={[styles.container, styles.centered]}>
                <Loader />
            </View>
        );
    }

    if (error || libraries.length === 0) {
        return (
            <View style={styles.container}>
                <NoInternetView
                    iconName="scales-3-line"
                    title={
                        error ? "Could Not Load Licenses" : "No Licenses Found"
                    }
                    description={
                        error ??
                        "License metadata is generated during native builds. Rebuild the app with prebuild or EAS to view open source notices."
                    }
                    onRetry={loadLibraries}
                />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <AnimatedLegendList
                data={libraries}
                extraData={colors}
                keyExtractor={(item) => item.id || item.name}
                estimatedItemSize={64}
                recycleItems
                onScroll={onScroll}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.listContent,
                    {
                        paddingTop: headerHeight + 8,
                        paddingBottom: insets.bottom + 32,
                    },
                ]}
                renderItem={({ item }) => (
                    <Pressable
                        style={({ pressed }) => [
                            styles.card,
                            pressed && styles.cardPressed,
                        ]}
                        onPress={() => handleOpenLibrary(item)}
                    >
                        <View style={styles.cardLeft}>
                            <View style={styles.cardIconContainer}>
                                <RemixIcon
                                    name="file-text-line"
                                    size={20}
                                    color={colors.accent}
                                    fallback={null}
                                />
                            </View>

                            <View style={styles.cardTextWrapper}>
                                <Text
                                    style={styles.cardTitle}
                                    numberOfLines={1}
                                >
                                    {item.name}
                                </Text>
                                <Text
                                    style={styles.cardSubtitle}
                                    numberOfLines={1}
                                >
                                    {getLibrarySubtitle(item)}
                                </Text>
                            </View>
                        </View>

                        <RemixIcon
                            name="arrow-right-s-line"
                            size={20}
                            color={colors.textSecondary}
                            fallback={null}
                        />
                    </Pressable>
                )}
            />

            <ModalBottomSheet
                detents={[0, "75%"]}
                index={sheetIndex}
                onIndexChange={handleSheetIndexChange}
                onCloseRequest={handleCloseSheet}
                lazy
                scrimColor="rgba(0, 0, 0, 0.4)"
                surface={
                    <View
                        style={[
                            StyleSheet.absoluteFill,
                            { backgroundColor: colors.surface },
                        ]}
                    />
                }
                surfaceStyle={{
                    borderTopLeftRadius: 24,
                    borderTopRightRadius: 24,
                }}
                settleDuration={300}
            >
                <View style={styles.sheetHandleContainer}>
                    <View style={styles.sheetHandle} />
                </View>

                {selectedLibrary && (
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={[
                            styles.sheetContent,
                            { paddingBottom: insets.bottom + 24 },
                        ]}
                    >
                        <Text style={[fraunces, styles.sheetTitle]}>
                            {selectedLibrary.name}
                        </Text>

                        <View style={styles.metaRow}>
                            {selectedLibrary.version ? (
                                <View style={styles.metaChip}>
                                    <Text style={styles.metaChipText}>
                                        v{selectedLibrary.version}
                                    </Text>
                                </View>
                            ) : null}

                            {selectedLibrary.organization ? (
                                <View style={styles.metaChip}>
                                    <Text style={styles.metaChipText}>
                                        {selectedLibrary.organization}
                                    </Text>
                                </View>
                            ) : null}

                            {selectedLibrary.website ? (
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.metaChip,
                                        pressed && styles.metaChipPressed,
                                    ]}
                                    onPress={() =>
                                        Linking.openURL(
                                            selectedLibrary.website!,
                                        )
                                    }
                                >
                                    <RemixIcon
                                        name="external-link-line"
                                        size={13}
                                        color={colors.accent}
                                        fallback={null}
                                    />
                                    <Text
                                        style={[
                                            styles.metaChipText,
                                            { color: colors.accent },
                                        ]}
                                    >
                                        Website
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {selectedLibrary.description ? (
                            <Text style={styles.sheetDescription}>
                                {selectedLibrary.description}
                            </Text>
                        ) : null}

                        {selectedLibrary.developers &&
                        selectedLibrary.developers.length > 0 ? (
                            <Text style={styles.developersText}>
                                By{" "}
                                {selectedLibrary.developers
                                    .map((dev) => dev.name)
                                    .filter(Boolean)
                                    .join(", ")}
                            </Text>
                        ) : null}

                        <View style={styles.licensesList}>
                            {selectedLibrary.licenses.map((license, idx) => (
                                <View
                                    key={`${license.name ?? "license"}-${idx}`}
                                    style={styles.licenseBox}
                                >
                                    {(license.name || license.year) && (
                                        <View style={styles.licenseHeader}>
                                            <Text style={styles.licenseName}>
                                                {license.name ?? "License"}
                                                {license.year
                                                    ? ` (${license.year})`
                                                    : ""}
                                            </Text>
                                            {license.url ? (
                                                <Pressable
                                                    onPress={() =>
                                                        Linking.openURL(
                                                            license.url!,
                                                        )
                                                    }
                                                    hitSlop={8}
                                                >
                                                    <RemixIcon
                                                        name="external-link-line"
                                                        size={16}
                                                        color={colors.accent}
                                                        fallback={null}
                                                    />
                                                </Pressable>
                                            ) : null}
                                        </View>
                                    )}

                                    <Text
                                        style={styles.licenseContent}
                                        selectable
                                    >
                                        {license.licenseContent?.trim() ||
                                            "No license text provided."}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </ScrollView>
                )}
            </ModalBottomSheet>
        </View>
    );
}

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.background,
        },
        centered: {
            justifyContent: "center",
            alignItems: "center",
        },
        listContent: {
            paddingHorizontal: 16,
            gap: 8,
        },
        card: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 12,
            borderRadius: 999,
            backgroundColor: colors.surface,
        },
        cardPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        cardLeft: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
            marginRight: 8,
        },
        cardIconContainer: {
            width: 48,
            height: 36,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.backgroundMuted,
            marginRight: 12,
        },
        cardTextWrapper: {
            flex: 1,
        },
        cardTitle: {
            fontSize: 16,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        cardSubtitle: {
            fontSize: 13,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
        sheetHandleContainer: {
            alignItems: "center",
            paddingTop: 10,
            paddingBottom: 6,
        },
        sheetHandle: {
            width: 36,
            height: 4,
            borderRadius: 999,
            backgroundColor: colors.borderStrong,
        },
        sheetContent: {
            paddingHorizontal: 20,
            paddingTop: 8,
            gap: 12,
        },
        sheetTitle: {
            fontSize: 22,
            color: colors.text,
        },
        metaRow: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
        },
        metaChip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingVertical: 6,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: colors.backgroundMuted,
        },
        metaChipPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        metaChipText: {
            fontSize: 12,
            fontFamily: "DMSans-Medium",
            color: colors.textSecondary,
        },
        sheetDescription: {
            fontSize: 14,
            lineHeight: 20,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
        developersText: {
            fontSize: 13,
            fontFamily: "DMSans-Medium",
            color: colors.textMuted,
        },
        licensesList: {
            gap: 12,
            marginTop: 4,
        },
        licenseBox: {
            backgroundColor: colors.background,
            borderRadius: 16,
            padding: 14,
            gap: 8,
            borderWidth: 1,
            borderColor: colors.border,
        },
        licenseHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 8,
            borderBottomWidth: 1,
            borderBottomColor: colors.divider,
        },
        licenseName: {
            fontSize: 14,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        licenseContent: {
            fontSize: 12,
            lineHeight: 18,
            fontFamily: Platform.select({
                ios: "Menlo",
                android: "monospace",
                default: "monospace",
            }),
            color: colors.textSecondary,
        },
    });
