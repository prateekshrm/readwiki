import { TextSizeSettingItem, ThemeSettingItem } from "@/app/(tabs)/settings";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import { useTheme } from "@/hooks/useTheme";
import type { Block } from "@/services/articleParser";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { Fragment, useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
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
    onScrollToTop: () => void;
    onSelectHeading: (heading: TocHeading) => void;
    extraItems?: ArticleToolbarPillItem[];
};

/**
 * Floating bottom toolbar pill for article actions, with its Table of Contents
 * and Appearance bottom sheets.
 */
export function ArticleToolbarPill({
    blocks,
    onScrollToTop,
    onSelectHeading,
    extraItems,
}: ArticleToolbarPillProps) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [tocIndex, setTocIndex] = useState(0);
    const [appearanceIndex, setAppearanceIndex] = useState(0);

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
                        {tocSections.length > 0 && (
                            <Text style={styles.tocCount}>
                                {tocSections.length}{" "}
                                {tocSections.length === 1
                                    ? "section"
                                    : "sections"}
                            </Text>
                        )}
                    </View>

                    <ScrollView
                        style={{ maxHeight: windowHeight * 0.55 }}
                        contentContainerStyle={styles.tocScrollContent}
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                    >
                        {tocSections.length > 0 ? (
                            <View style={styles.tocList}>
                                {tocSections.map((section, sectionIdx) => (
                                    <View
                                        key={
                                            section.parent?.blockIndex ??
                                            `orphan-${sectionIdx}`
                                        }
                                        style={styles.tocSectionCard}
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
                                                    numberOfLines={2}
                                                    style={styles.tocParentText}
                                                >
                                                    {section.parent.text}
                                                </Text>
                                                <RemixIcon
                                                    name="arrow-right-s-line"
                                                    size={18}
                                                    color={colors.textMuted}
                                                    fallback={null}
                                                />
                                            </Pressable>
                                        )}

                                        {section.children.map(
                                            (child, childIdx) => {
                                                const subIndent =
                                                    Math.max(
                                                        0,
                                                        child.level - 3,
                                                    ) * 14;
                                                const showDivider =
                                                    !!section.parent ||
                                                    childIdx > 0;

                                                return (
                                                    <Pressable
                                                        key={child.blockIndex}
                                                        style={({
                                                            pressed,
                                                        }) => [
                                                            styles.tocChildItem,
                                                            showDivider &&
                                                                styles.tocChildDivider,
                                                            {
                                                                paddingLeft:
                                                                    18 +
                                                                    subIndent,
                                                            },
                                                            pressed &&
                                                                styles.tocItemPressed,
                                                        ]}
                                                        onPress={() =>
                                                            handleHeadingPress(
                                                                child,
                                                            )
                                                        }
                                                    >
                                                        <View
                                                            style={
                                                                styles.tocChildDot
                                                            }
                                                        />
                                                        <Text
                                                            numberOfLines={2}
                                                            style={
                                                                styles.tocChildText
                                                            }
                                                        >
                                                            {child.text}
                                                        </Text>
                                                    </Pressable>
                                                );
                                            },
                                        )}
                                    </View>
                                ))}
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
        tocCount: {
            fontSize: 13,
            fontFamily: "DMSans-Medium",
            color: colors.textMuted,
        },
        tocScrollContent: {
            paddingBottom: 4,
        },
        tocList: {
            gap: 10,
        },
        tocSectionCard: {
            backgroundColor: colors.background,
            borderRadius: 16,
            overflow: "hidden",
        },
        tocParentItem: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingVertical: 14,
            paddingHorizontal: 14,
        },
        tocParentText: {
            flex: 1,
            fontSize: 15,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },
        tocChildItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 11,
            paddingRight: 14,
        },
        tocChildDivider: {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.divider,
        },
        tocChildDot: {
            width: 5,
            height: 5,
            borderRadius: 99,
            backgroundColor: colors.textMuted,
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
    });
