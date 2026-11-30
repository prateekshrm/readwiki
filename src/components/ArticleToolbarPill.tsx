import { TextSizeSettingItem, ThemeSettingItem } from "@/app/(tabs)/settings";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import { useTheme } from "@/hooks/useTheme";
import type { Block } from "@/services/articleParser";
import type { ArticleLanguage } from "@/services/wikipedia";
import { LegendList } from "@legendapp/list/react-native";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
    Keyboard,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from "react-native";
import RemixIcon, { IconName } from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type ArticleToolbarPillItem = {
    key: string;
    icon: IconName;
    accessibilityLabel: string;
    onPress: () => void;
};

export type TocHeading = {
    text: string;
    level: number;
    blockIndex: number;
    parentBlockIndex: number | null;
};

type ArticleToolbarPillProps = {
    blocks: Block[];
    languages?: ArticleLanguage[];
    onScrollToTop: () => void;
    onSelectHeading: (heading: TocHeading) => void;
    onSelectLanguage?: (language: ArticleLanguage) => void;
    extraItems?: ArticleToolbarPillItem[];
};

/**
 * Floating bottom toolbar pill for article actions, with its Languages,
 * Table of Contents, and Appearance bottom sheets.
 */
export function ArticleToolbarPill({
    blocks,
    languages = [],
    onScrollToTop,
    onSelectHeading,
    onSelectLanguage,
    extraItems,
}: ArticleToolbarPillProps) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [languagesIndex, setLanguagesIndex] = useState(0);
    const [tocIndex, setTocIndex] = useState(0);
    const [appearanceIndex, setAppearanceIndex] = useState(0);
    const [languageSearch, setLanguageSearch] = useState("");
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

    const tocSections = useMemo(() => {
        type TocSection = {
            parent: TocHeading | null;
            children: TocHeading[];
        };

        const sections: TocSection[] = [];
        let currentSection: TocSection | null = null;
        let currentParentIndex: number | null = null;

        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            if (block.type !== "heading") continue;

            if (block.level === 2) {
                currentParentIndex = i;
            }

            const heading: TocHeading = {
                text: block.text,
                level: block.level,
                blockIndex: i,
                parentBlockIndex: block.level === 2 ? i : currentParentIndex,
            };

            if (heading.level === 2 || !currentSection) {
                currentSection = {
                    parent: heading.level === 2 ? heading : null,
                    children: heading.level === 2 ? [] : [heading],
                };
                sections.push(currentSection);
            } else {
                currentSection.children.push(heading);
            }
        }

        return sections;
    }, [blocks]);

    const items = useMemo<ArticleToolbarPillItem[]>(
        () => [
            {
                key: "scroll-to-top",
                icon: "arrow-up-line",
                accessibilityLabel: "Scroll to top",
                onPress: onScrollToTop,
            },
            {
                key: "languages",
                icon: "translate-2",
                accessibilityLabel: "Article languages",
                onPress: () => setLanguagesIndex(1),
            },
            {
                key: "toc",
                icon: "list-unordered",
                accessibilityLabel: "Table of contents",
                onPress: () => setTocIndex(1),
            },
            {
                key: "appearance",
                icon: "palette-line",
                accessibilityLabel: "Appearance",
                onPress: () => setAppearanceIndex(1),
            },
            ...(extraItems ?? []),
        ],
        [onScrollToTop, extraItems],
    );

    const handleCloseLanguages = useCallback(() => {
        Keyboard.dismiss();
        setLanguagesIndex(0);
        setLanguageSearch("");
    }, []);

    const handleLanguagesIndexChange = useCallback((nextIndex: number) => {
        setLanguagesIndex(nextIndex);
        if (nextIndex === 0) {
            Keyboard.dismiss();
            setLanguageSearch("");
        }
    }, []);

    const handleLanguagePress = useCallback(
        (language: ArticleLanguage) => {
            handleCloseLanguages();
            onSelectLanguage?.(language);
        },
        [handleCloseLanguages, onSelectLanguage],
    );

    const filteredLanguages = useMemo(() => {
        const query = languageSearch.trim().toLowerCase();
        if (!query) return languages;

        return languages.filter(
            (lang) =>
                lang.langname.toLowerCase().includes(query) ||
                lang.autonym.toLowerCase().includes(query) ||
                lang.title.toLowerCase().includes(query) ||
                lang.lang.toLowerCase().includes(query),
        );
    }, [languages, languageSearch]);

    const languageListMaxHeight = Math.max(
        160,
        Math.min(
            windowHeight * 0.55,
            windowHeight - keyboardHeight - insets.top - 160,
        ),
    );

    const renderLanguageItem = useCallback(
        ({ item }: { item: ArticleLanguage }) => {
            const hasDistinctLangname =
                item.autonym.toLowerCase() !== item.langname.toLowerCase();
            const subtitle = hasDistinctLangname
                ? `${item.autonym} (${item.langname})`
                : item.autonym;

            return (
                <Pressable
                    style={({ pressed }) => [
                        styles.languageItem,
                        pressed && styles.languageItemPressed,
                    ]}
                    onPress={() => handleLanguagePress(item)}
                >
                    <View style={styles.languageTextWrapper}>
                        <Text style={styles.languageName} numberOfLines={1}>
                            {item.title}
                        </Text>
                        <Text
                            style={styles.languageLocalName}
                            numberOfLines={1}
                        >
                            {subtitle}
                        </Text>
                    </View>

                    <View style={styles.languageRight}>
                        <Text style={styles.languageCode}>
                            {item.lang.toUpperCase()}
                        </Text>
                        <RemixIcon
                            name="arrow-right-s-line"
                            size={18}
                            color={colors.textMuted}
                            fallback={null}
                        />
                    </View>
                </Pressable>
            );
        },
        [colors.textMuted, handleLanguagePress, styles],
    );

    const handleHeadingPress = (heading: TocHeading) => {
        setTocIndex(0);
        onSelectHeading(heading);
    };

    return (
        <>
            <View
                pointerEvents="box-none"
                style={[
                    styles.wrapper,
                    {
                        paddingTop: 28,
                        paddingBottom: insets.bottom + 14,
                    },
                ]}
            >
                <View
                    pointerEvents="none"
                    style={[styles.bottomBackdrop, { height: insets.bottom }]}
                />
                <LinearGradient
                    pointerEvents="none"
                    colors={["transparent", colors.background]}
                    style={[
                        styles.gradient,
                        {
                            height: "100%",
                            bottom: insets.bottom,
                        },
                    ]}
                />
                <View style={styles.pill}>
                    {items.map((item, index) => (
                        <Fragment key={item.key}>
                            {index > 0 && <View style={styles.divider} />}
                            <Pressable
                                style={({ pressed }) => [
                                    styles.button,
                                    pressed && styles.buttonPressed,
                                ]}
                                onPress={item.onPress}
                                accessibilityRole="button"
                                accessibilityLabel={item.accessibilityLabel}
                            >
                                <RemixIcon
                                    name={item.icon}
                                    size={20}
                                    color={colors.text}
                                    fallback={null}
                                />
                            </Pressable>
                        </Fragment>
                    ))}
                </View>
            </View>

            {/* Languages Sheet */}
            <ModalBottomSheet
                detents={[0, "content"]}
                index={languagesIndex}
                onIndexChange={handleLanguagesIndexChange}
                onCloseRequest={handleCloseLanguages}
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
                        styles.bottomSheetContent,
                        styles.languageSheetContent,
                        {
                            paddingBottom:
                                Math.max(insets.bottom, keyboardHeight) + 16,
                        },
                    ]}
                >
                    <View style={[styles.tocHeader, { marginBottom: 0 }]}>
                        <View style={styles.languageTitleGroup}>
                            <Text
                                style={[
                                    fraunces,
                                    styles.bottomSheetTitle,
                                    { marginBottom: 0, paddingHorizontal: 0 },
                                ]}
                            >
                                Languages
                            </Text>
                            <Text style={styles.languageSheetSubtitle}>
                                Read this article in another language.
                            </Text>
                        </View>
                    </View>

                    {languages.length > 0 && (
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
                                value={languageSearch}
                                onChangeText={setLanguageSearch}
                                placeholder="Search languages..."
                                placeholderTextColor={colors.textMuted}
                                autoCorrect={false}
                                autoCapitalize="none"
                            />
                            {languageSearch.length > 0 && (
                                <Pressable
                                    onPress={() => setLanguageSearch("")}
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
                    )}

                    {languages.length === 0 ? (
                        <Text style={styles.tocEmptyText}>
                            No other languages available for this article.
                        </Text>
                    ) : (
                        <LegendList
                            data={filteredLanguages}
                            extraData={colors}
                            keyExtractor={(item) => item.lang}
                            renderItem={renderLanguageItem}
                            estimatedItemSize={64}
                            recycleItems
                            style={{ maxHeight: languageListMaxHeight }}
                            contentContainerStyle={styles.languageListContent}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            ListEmptyComponent={
                                <View style={styles.languageEmptyState}>
                                    <Text style={styles.languageEmptyText}>
                                        No matching languages found.
                                    </Text>
                                </View>
                            }
                        />
                    )}
                </View>
            </ModalBottomSheet>

            {/* Table of Contents Sheet */}
            <ModalBottomSheet
                detents={[0, "content"]}
                index={tocIndex}
                onIndexChange={setTocIndex}
                onCloseRequest={() => setTocIndex(0)}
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
                        styles.bottomSheetContent,
                        { paddingBottom: insets.bottom + 16 },
                    ]}
                >
                    <View style={styles.tocHeader}>
                        <Text
                            style={[
                                fraunces,
                                styles.bottomSheetTitle,
                                { marginBottom: 0, paddingHorizontal: 0 },
                            ]}
                        >
                            Table of Contents
                        </Text>
                    </View>

                    <ScrollView
                        style={{ maxHeight: windowHeight * 0.55 + 60 }}
                        contentContainerStyle={styles.tocScrollContent}
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                    >
                        {tocSections.length > 0 ? (
                            <View style={styles.tocList}>
                                {tocSections.map((section, sectionIdx) => {
                                    const sectionNumber = sectionIdx + 1;

                                    return (
                                        <View
                                            key={
                                                section.parent?.blockIndex ??
                                                `orphan-${sectionIdx}`
                                            }
                                            style={[
                                                styles.tocSection,
                                                sectionIdx > 0 &&
                                                    styles.tocSectionDivider,
                                            ]}
                                        >
                                            {section.parent && (
                                                <Pressable
                                                    style={({ pressed }) => [
                                                        styles.tocParentItem,
                                                        pressed &&
                                                            styles.tocItemPressed,
                                                    ]}
                                                    onPress={() =>
                                                        handleHeadingPress(
                                                            section.parent!,
                                                        )
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.tocParentNumber
                                                        }
                                                    >
                                                        {sectionNumber}
                                                    </Text>
                                                    <Text
                                                        numberOfLines={2}
                                                        style={
                                                            styles.tocParentText
                                                        }
                                                    >
                                                        {section.parent.text}
                                                    </Text>
                                                </Pressable>
                                            )}

                                            {section.children.length > 0 && (
                                                <View
                                                    style={
                                                        section.parent
                                                            ? styles.tocChildrenGroup
                                                            : undefined
                                                    }
                                                >
                                                    {section.children.map(
                                                        (child, childIdx) => {
                                                            const subIndent =
                                                                Math.max(
                                                                    0,
                                                                    child.level -
                                                                        3,
                                                                ) * 14;
                                                            const childNumber =
                                                                section.parent
                                                                    ? `${sectionNumber}.${childIdx + 1}`
                                                                    : `${childIdx + 1}`;

                                                            return (
                                                                <Pressable
                                                                    key={
                                                                        child.blockIndex
                                                                    }
                                                                    style={({
                                                                        pressed,
                                                                    }) => [
                                                                        styles.tocChildItem,
                                                                        pressed &&
                                                                            styles.tocItemPressed,
                                                                    ]}
                                                                    onPress={() =>
                                                                        handleHeadingPress(
                                                                            child,
                                                                        )
                                                                    }
                                                                >
                                                                    {section.parent && (
                                                                        <View
                                                                            style={[
                                                                                styles.tocChildBranch,
                                                                                {
                                                                                    width:
                                                                                        10 +
                                                                                        subIndent,
                                                                                },
                                                                            ]}
                                                                        />
                                                                    )}
                                                                    <Text
                                                                        style={[
                                                                            styles.tocChildNumber,
                                                                            !section.parent && {
                                                                                paddingLeft:
                                                                                    8 +
                                                                                    subIndent,
                                                                            },
                                                                        ]}
                                                                    >
                                                                        {
                                                                            childNumber
                                                                        }
                                                                    </Text>
                                                                    <Text
                                                                        numberOfLines={
                                                                            2
                                                                        }
                                                                        style={
                                                                            styles.tocChildText
                                                                        }
                                                                    >
                                                                        {
                                                                            child.text
                                                                        }
                                                                    </Text>
                                                                </Pressable>
                                                            );
                                                        },
                                                    )}
                                                </View>
                                            )}
                                        </View>
                                    );
                                })}
                            </View>
                        ) : (
                            <Text style={styles.tocEmptyText}>
                                No headings in this article.
                            </Text>
                        )}
                    </ScrollView>
                </View>
            </ModalBottomSheet>

            {/* Appearance Sheet */}
            <ModalBottomSheet
                detents={[0, "content"]}
                index={appearanceIndex}
                onIndexChange={setAppearanceIndex}
                onCloseRequest={() => setAppearanceIndex(0)}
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
                        styles.bottomSheetContent,
                        { paddingBottom: insets.bottom + 16 },
                    ]}
                >
                    <Text style={[fraunces, styles.bottomSheetTitle]}>
                        Appearance
                    </Text>

                    <View style={styles.appearanceItems}>
                        <ThemeSettingItem
                            style={{ backgroundColor: colors.background }}
                        />
                        <TextSizeSettingItem
                            showPreview={false}
                            style={{ backgroundColor: colors.background }}
                        />
                    </View>
                </View>
            </ModalBottomSheet>
        </>
    );
}

export default ArticleToolbarPill;

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        wrapper: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: "center",
        },
        bottomBackdrop: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: colors.background,
        },
        gradient: {
            position: "absolute",
            left: 0,
            right: 0,
        },
        pill: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface,
            borderRadius: 999,
            padding: 3,
            gap: 3,
            shadowColor: "#000000",
            shadowOffset: {
                width: 0,
                height: 5,
            },
            shadowRadius: 10,
            shadowOpacity: 0.2,
            elevation: 10,
        },
        button: {
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 999,
        },
        buttonPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        divider: {
            width: 1,
            height: 16,
            backgroundColor: colors.border,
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
            backgroundColor: colors.textSecondary,
        },
        bottomSheetContent: {
            paddingHorizontal: 16,
            paddingTop: 8,
        },
        bottomSheetTitle: {
            fontSize: 22,
            color: colors.text,
            marginBottom: 16,
            paddingHorizontal: 4,
        },
        tocHeader: {
            flexDirection: "row",
            alignItems: "baseline",
            justifyContent: "space-between",
            paddingBottom: 12,
            marginBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.divider,
            paddingHorizontal: 4,
        },
        tocScrollContent: {
            paddingBottom: 4,
        },
        tocList: {
            paddingBottom: 4,
        },
        tocSection: {
            paddingVertical: 4,
        },
        tocSectionDivider: {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.divider,
        },
        tocParentItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 10,
            paddingHorizontal: 8,
            borderRadius: 10,
        },
        tocParentNumber: {
            minWidth: 22,
            fontSize: 13,
            fontFamily: "DMSans-SemiBold",
            fontVariant: ["tabular-nums"],
            color: colors.textMuted,
        },
        tocParentText: {
            flex: 1,
            fontSize: 15,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        tocChildrenGroup: {
            marginLeft: 12,
            borderLeftWidth: 1.5,
            borderLeftColor: colors.divider,
            marginBottom: 4,
        },
        tocChildItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingVertical: 8,
            paddingRight: 8,
            borderRadius: 10,
        },
        tocChildBranch: {
            height: 1.5,
            backgroundColor: colors.divider,
        },
        tocChildNumber: {
            minWidth: 28,
            fontSize: 12,
            fontFamily: "DMSans-Medium",
            fontVariant: ["tabular-nums"],
            color: colors.textMuted,
        },
        tocChildText: {
            flex: 1,
            fontSize: 14,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
        },
        tocItemPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        tocEmptyText: {
            fontSize: 15,
            fontFamily: "DMSans-Regular",
            color: colors.textMuted,
            paddingVertical: 16,
            paddingHorizontal: 4,
        },
        appearanceItems: {
            gap: 12,
        },
        languageSheetContent: {
            gap: 12,
        },
        languageTitleGroup: {
            flex: 1,
            gap: 2,
        },
        languageSheetSubtitle: {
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
        languageListContent: {
            gap: 6,
            paddingBottom: 4,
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
            gap: 6,
        },
        languageCode: {
            fontSize: 12,
            fontFamily: "DMSans-SemiBold",
            color: colors.textSecondary,
        },
        languageEmptyState: {
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 32,
        },
        languageEmptyText: {
            fontSize: 14,
            fontFamily: "DMSans-Regular",
            color: colors.textSecondary,
            textAlign: "center",
        },
    });
