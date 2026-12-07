import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import { useTheme } from "@/hooks/useTheme";
import {
    getWikipediaLanguages,
    type WikipediaLanguage,
} from "@/services/wikipedia";
import { setPreference, usePreferencesStore } from "@/stores/preferences.store";
import { LegendList } from "@legendapp/list/react-native";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Keyboard,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from "react-native";
import RemixIcon from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Loader from "./Loader";

type LanguageSwitcherProps = {
    onLanguagesLoaded?: (languages: WikipediaLanguage[]) => void;
};

export function LanguageSwitcher({ onLanguagesLoaded }: LanguageSwitcherProps) {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();

    const currentLanguage = usePreferencesStore((state) => state.language);
    const systemLanguage = usePreferencesStore((state) => state.systemLanguage);
    const resolvedLanguage = usePreferencesStore(
        (state) => state.resolvedLanguage,
    );

    const [isOpen, setIsOpen] = useState(false);
    const [languages, setLanguages] = useState<WikipediaLanguage[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    useEffect(() => {
        const showEvent =
            Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
        const hideEvent =
            Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

        const showSub = Keyboard.addListener(showEvent, (event) => {
            setKeyboardHeight(event.endCoordinates.height);
        });
        const hideSub = Keyboard.addListener(hideEvent, () => {
            setKeyboardHeight(0);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);

    const loadLanguages = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await getWikipediaLanguages();
            setLanguages(list);
            onLanguagesLoaded?.(list);
        } catch {
            setError("Unable to load Wikipedia languages.");
        } finally {
            setLoading(false);
        }
    }, [onLanguagesLoaded]);

    const handleOpen = useCallback(() => {
        setIsOpen(true);
        if (languages.length === 0 && !loading) {
            void loadLanguages();
        }
    }, [languages.length, loading, loadLanguages]);

    const handleClose = useCallback(() => {
        Keyboard.dismiss();
        setIsOpen(false);
        setSearchQuery("");
    }, []);

    const handleSelectLanguage = useCallback(
        (code: string) => {
            setPreference("language", code);
            handleClose();
        },
        [handleClose],
    );

    const handleIndexChange = useCallback(
        (nextIndex: number) => {
            if (nextIndex === 0) {
                handleClose();
            }
        },
        [handleClose],
    );

    const filteredLanguages = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return languages;

        return languages.filter(
            (lang) =>
                lang.name.toLowerCase().includes(query) ||
                lang.localname.toLowerCase().includes(query) ||
                lang.code.toLowerCase().includes(query),
        );
    }, [languages, searchQuery]);

    const systemLangInfo = useMemo(
        () => languages.find((lang) => lang.code === systemLanguage) ?? null,
        [languages, systemLanguage],
    );

    const systemSubtitle = useMemo(() => {
        if (!systemLangInfo) {
            return systemLanguage.toUpperCase();
        }
        return systemLangInfo.name === systemLangInfo.localname
            ? systemLangInfo.name
            : `${systemLangInfo.name} (${systemLangInfo.localname})`;
    }, [systemLangInfo, systemLanguage]);

    const selectedLanguage = useMemo(
        () =>
            currentLanguage === "system"
                ? null
                : (languages.find((lang) => lang.code === currentLanguage) ??
                  null),
        [languages, currentLanguage],
    );

    const listMaxHeight = Math.max(
        160,
        Math.min(
            windowHeight * 0.55,
            windowHeight - keyboardHeight - insets.top - 160,
        ),
    );

    const renderOptionRow = useCallback(
        ({
            name,
            subtitle,
            code,
            isSelected,
            onPress,
        }: {
            name: string;
            subtitle: string;
            code: string;
            isSelected: boolean;
            onPress: () => void;
        }) => (
            <Pressable
                style={({ pressed }) => [
                    styles.languageItem,
                    isSelected && styles.languageItemSelected,
                    pressed && styles.languageItemPressed,
                ]}
                onPress={onPress}
            >
                <View style={styles.languageTextWrapper}>
                    <Text style={styles.languageName} numberOfLines={1}>
                        {name}
                    </Text>
                    <Text style={styles.languageLocalName} numberOfLines={1}>
                        {subtitle}
                    </Text>
                </View>

                <View style={styles.languageRight}>
                    <Text style={styles.languageCode}>
                        {code.toUpperCase()}
                    </Text>
                    {isSelected && (
                        <RemixIcon
                            name="checkbox-circle-fill"
                            size={20}
                            color={colors.accent}
                            fallback={null}
                        />
                    )}
                </View>
            </Pressable>
        ),
        [colors.accent, styles],
    );

    const renderLanguageItem = useCallback(
        ({ item }: { item: WikipediaLanguage }) =>
            renderOptionRow({
                name: item.name,
                subtitle: item.localname,
                code: item.code,
                isSelected: item.code === currentLanguage,
                onPress: () => handleSelectLanguage(item.code),
            }),
        [currentLanguage, handleSelectLanguage, renderOptionRow],
    );

    return (
        <>
            <Pressable
                style={({ pressed }) => [
                    styles.switcher,
                    pressed && styles.switcherPressed,
                ]}
                onPress={handleOpen}
                accessibilityRole="button"
                accessibilityLabel={
                    currentLanguage === "system"
                        ? `Change Wikipedia language, current system (${resolvedLanguage})`
                        : `Change Wikipedia language, current ${currentLanguage}`
                }
            >
                <Text style={styles.switcherText}>
                    {currentLanguage === "system"
                        ? "AUTO"
                        : currentLanguage.toUpperCase()}
                </Text>
                <RemixIcon
                    name="arrow-down-s-line"
                    size={16}
                    color={colors.textSecondary}
                    fallback={null}
                />
            </Pressable>

            <ModalBottomSheet
                detents={[0, "content"]}
                index={isOpen ? 1 : 0}
                onIndexChange={handleIndexChange}
                onCloseRequest={handleClose}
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

                <View
                    style={[
                        styles.sheetContent,
                        {
                            paddingBottom:
                                Math.max(insets.bottom, keyboardHeight) + 16,
                        },
                    ]}
                >
                    <View style={styles.sheetHeader}>
                        <View style={styles.sheetTitleGroup}>
                            <Text style={[fraunces, styles.sheetTitle]}>
                                Wikipedia Language
                            </Text>
                            <Text style={styles.sheetSubtitle}>
                                Used for featured articles, search, and Flow.
                            </Text>
                        </View>
                    </View>

                    <View style={styles.searchContainer}>
                        <RemixIcon
                            name="search-2-line"
                            size={20}
                            color={colors.textMuted}
                            style={styles.searchLeftIcon}
                            fallback={null}
                        />
                        <TextInput
                            style={styles.searchInput}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            placeholder="Search languages..."
                            placeholderTextColor={colors.textMuted}
                            autoCorrect={false}
                            autoCapitalize="none"
                        />
                        {searchQuery.length > 0 && (
                            <Pressable
                                onPress={() => setSearchQuery("")}
                                style={styles.searchClearButton}
                                hitSlop={8}
                            >
                                <RemixIcon
                                    name="close-line"
                                    size={20}
                                    color={colors.textMuted}
                                    fallback={null}
                                />
                            </Pressable>
                        )}
                    </View>

                    {loading ? (
                        <View style={styles.stateContainer}>
                            <Loader />
                        </View>
                    ) : error ? (
                        <View style={styles.stateContainer}>
                            <Text style={styles.stateText}>{error}</Text>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.retryButton,
                                    pressed && styles.switcherPressed,
                                ]}
                                onPress={loadLanguages}
                            >
                                <Text style={styles.retryButtonText}>
                                    Retry
                                </Text>
                            </Pressable>
                        </View>
                    ) : (
                        <LegendList
                            data={filteredLanguages}
                            extraData={[
                                colors,
                                currentLanguage,
                                systemLanguage,
                            ]}
                            keyExtractor={(item) => item.code}
                            renderItem={renderLanguageItem}
                            estimatedItemSize={64}
                            recycleItems
                            style={{ maxHeight: listMaxHeight }}
                            contentContainerStyle={styles.listContent}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            ListHeaderComponent={
                                !searchQuery.trim() ? (
                                    <View style={styles.selectedHeader}>
                                        {renderOptionRow({
                                            name: "Auto (System Default)",
                                            subtitle: systemSubtitle,
                                            code: systemLanguage,
                                            isSelected:
                                                currentLanguage === "system",
                                            onPress: () =>
                                                handleSelectLanguage("system"),
                                        })}
                                        {selectedLanguage &&
                                            renderLanguageItem({
                                                item: selectedLanguage,
                                            })}
                                        <View style={styles.selectedDivider} />
                                    </View>
                                ) : undefined
                            }
                            ListEmptyComponent={
                                <View style={styles.stateContainer}>
                                    <Text style={styles.stateText}>
                                        No matching languages found.
                                    </Text>
                                </View>
                            }
                        />
                    )}
                </View>
            </ModalBottomSheet>
        </>
    );
}

export default LanguageSwitcher;

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        switcher: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            height: 36,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: colors.backgroundMuted,
            gap: 4,
        },
        switcherPressed: {
            opacity: 0.75,
        },
        switcherText: {
            fontSize: 12,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        sheetHandleContainer: {
            alignItems: "center",
            paddingTop: 10,
            paddingBottom: 6,
        },
        sheetHandle: {
            width: 36,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.borderStrong,
        },
        sheetContent: {
            paddingHorizontal: 16,
            paddingTop: 6,
            gap: 12,
        },
        sheetHeader: {
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
        },
        sheetTitleGroup: {
            flex: 1,
            gap: 2,
        },
        sheetTitle: {
            fontSize: 22,
            marginBottom: 4,
            color: colors.text,
        },
        sheetSubtitle: {
            fontSize: 14,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
        searchContainer: {
            position: "relative",
            justifyContent: "center",
        },
        searchInput: {
            backgroundColor: colors.surfaceMuted,
            borderRadius: 100,
            paddingLeft: 44,
            paddingRight: 44,
            fontSize: 16,
            fontFamily: "DMSans-Medium",
            color: colors.text,
        },
        searchLeftIcon: {
            position: "absolute",
            left: 12,
            zIndex: 1,
        },
        searchClearButton: {
            position: "absolute",
            right: 12,
            zIndex: 1,
            justifyContent: "center",
            alignItems: "center",
        },
        listContent: {
            gap: 6,
            paddingBottom: 8,
        },
        selectedHeader: {
            gap: 10,
            marginBottom: 12,
        },
        selectedDivider: {
            height: 1,
            backgroundColor: colors.divider,
        },
        languageItem: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderRadius: 16,
            backgroundColor: colors.surfaceMuted,
        },
        languageItemSelected: {
            backgroundColor: colors.backgroundMuted,
        },
        languageItemPressed: {
            filter: "brightness(0.90)",
        },
        languageTextWrapper: {
            flex: 1,
            marginRight: 12,
            gap: 2,
        },
        languageName: {
            fontSize: 16,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        languageLocalName: {
            fontSize: 13,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
        languageRight: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
        },
        languageCode: {
            fontSize: 12,
            fontFamily: "DMSans-SemiBold",
            color: colors.textSecondary,
        },
        stateContainer: {
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 32,
            gap: 10,
        },
        stateText: {
            fontSize: 14,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
            textAlign: "center",
        },
        retryButton: {
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: 999,
            backgroundColor: colors.backgroundMuted,
        },
        retryButtonText: {
            fontSize: 14,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
    });
