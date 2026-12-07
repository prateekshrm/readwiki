import ArticlePreviewSheet from "@/components/ArticlePreviewSheet";
import ArticleSkeleton from "@/components/ArticleSkeleton";
import {
    ArticleToolbarPill,
    type TocHeading,
} from "@/components/ArticleToolbarPill";
import GalleryView from "@/components/GalleryView";
import { useScreenScroll } from "@/components/HeaderScroll";
import InfoboxSheet from "@/components/InfoboxSheet";
import NoInternetView from "@/components/NoInternetView";
import ReferenceSheet, {
    type ActiveReference,
} from "@/components/ReferenceSheet";
import RichText from "@/components/RichText";
import TableView from "@/components/TableView";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import useNetworkStatus from "@/hooks/useNetworkStatus";
import { useTheme } from "@/hooks/useTheme";
import {
    parseArticleContent,
    type Block,
    type Span,
} from "@/services/articleParser";
import { getFullArticle, type ArticleLanguage } from "@/services/wikipedia";
import { useArticleCacheStore } from "@/stores/articleCache.store";
import { addToHistory } from "@/stores/articleHistory.store";
import { useLayoutStore } from "@/stores/layout.store";
import {
    getPreferences,
    usePreferencesStore,
} from "@/stores/preferences.store";
import { toggleSavedArticle, useIsSaved } from "@/stores/savedArticles.store";
import { toast } from "@/stores/toast.store";
import type { LegendListRef } from "@legendapp/list/react-native";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import { Image } from "expo-image";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Linking,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import RemixIcon from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MAX_HERO_HEIGHT = 560;

// Metadata used for the article header and for saving the article.
type ArticleMeta = {
    title: string;
    description?: string;
    thumbnail?: string;
    heroImage?: string;
    heroWidth?: number;
    heroHeight?: number;
};

// Wikipedia thumbnails embed their width (e.g. ".../250px-Foo.jpg").
// Bump it up so the full-screen image viewer shows a sharp version.
const biggerImage = (src: string) => src.replace(/\/(\d+)px-/, "/1280px-");

const openImage = (src: string) => {
    router.navigate({
        pathname: "/image/[image]",
        params: { image: biggerImage(src) },
    });
};

const articleUrl = (item: any, lang?: string) =>
    item.fullurl ??
    item.canonicalurl ??
    `https://${lang || getPreferences().resolvedLanguage || "en"}.wikipedia.org/wiki/${encodeURIComponent(
        String(item.title).replace(/ /g, "_"),
    )}`;

const shareArticle = async (item: any, lang?: string) => {
    try {
        await Share.share({
            message: articleUrl(item, lang),
            url: articleUrl(item, lang),
            title: item.title,
        });
    } catch {
        // User dismissed the share sheet; nothing to do.
    }
};

const openOnWikipedia = async (item: ArticleMeta, lang?: string) => {
    try {
        await Linking.openURL(articleUrl(item, lang));
    } catch (error) {
        console.log("Failed to open article on Wikipedia:", error);
        toast.error(
            "Couldn't Open Wikipedia",
            "Unable to open the link in your browser.",
        );
    }
};

// Header buttons that save / unsave the current article and open the actions sheet.
const HeaderRight = ({
    meta,
    lang,
    onMorePress,
    disabled,
}: {
    meta: ArticleMeta;
    lang: string;
    onMorePress: () => void;
    disabled: boolean;
}) => {
    const saved = useIsSaved(meta.title, lang);
    const { colors } = useTheme();

    return (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
                style={({ pressed }) => [
                    styles.headerRightButton,
                    { backgroundColor: colors.backgroundMuted },
                    !disabled && pressed && styles.headerRightButtonPressed,
                    disabled && {
                        opacity: 0.6,
                    },
                ]}
                onPress={() =>
                    toggleSavedArticle({
                        title: meta.title,
                        thumbnail: meta.thumbnail,
                        savedAt: Date.now(),
                        language: lang,
                    })
                }
                disabled={disabled}
            >
                <RemixIcon
                    name={saved ? "bookmark-fill" : "bookmark-line"}
                    size={20}
                    color={colors.text}
                    fallback={null}
                />
            </Pressable>
            <Pressable
                style={({ pressed }) => [
                    styles.headerRightButton,
                    { backgroundColor: colors.backgroundMuted },
                    !disabled && pressed && styles.headerRightButtonPressed,
                    disabled && {
                        opacity: 0.6,
                    },
                ]}
                onPress={onMorePress}
                disabled={disabled}
            >
                <RemixIcon
                    name="more-fill"
                    size={20}
                    color={colors.text}
                    fallback={null}
                />
            </Pressable>
        </View>
    );
};

type ArticleBlockItemProps = {
    block: Block;
    blockIndex: number;
    isCollapsed?: boolean;
    onToggleHeading?: (index: number) => void;
    iconColor: string;
    fontScale: number;
    styles: ReturnType<typeof createStyles>;
    onLinkPress: (title: string) => void;
    onRefPress?: (refId: string, label: string) => void;
    onImagePress?: (src: string) => void;
    articleTitle?: string;
};

const ArticleBlockItem = memo(
    ({
        block,
        blockIndex,
        isCollapsed = false,
        onToggleHeading,
        iconColor,
        fontScale,
        styles,
        onLinkPress,
        onRefPress,
        onImagePress,
        articleTitle,
    }: ArticleBlockItemProps) => {
        switch (block.type) {
            case "heading": {
                const headingStyle =
                    block.level === 2
                        ? styles.heading2
                        : block.level === 3
                          ? styles.heading3
                          : block.level === 4
                            ? styles.heading4
                            : styles.heading5;

                const headingSize =
                    (block.level === 2
                        ? 28
                        : block.level === 3
                          ? 24
                          : block.level === 4
                            ? 20
                            : 16) * fontScale;

                if (block.level !== 2) {
                    return (
                        <Text
                            selectable
                            style={[
                                fraunces,
                                headingStyle,
                                {
                                    color: styles.headingText.color,
                                    paddingHorizontal: 16,
                                    fontSize: headingSize,
                                },
                            ]}
                        >
                            {block.text}
                        </Text>
                    );
                }

                return (
                    <Pressable
                        onPress={() => onToggleHeading?.(blockIndex)}
                        accessibilityRole="button"
                        accessibilityLabel={block.text}
                        accessibilityState={{ expanded: !isCollapsed }}
                        style={({ pressed }) => [
                            styles.headingRow,
                            headingStyle,
                            pressed && styles.headingPressed,
                        ]}
                    >
                        <RemixIcon
                            name={
                                isCollapsed
                                    ? "arrow-down-s-line"
                                    : "arrow-up-s-line"
                            }
                            size={24}
                            color={iconColor}
                            fallback={null}
                        />
                        <Text
                            style={[
                                fraunces,
                                styles.headingText,
                                { fontSize: headingSize },
                            ]}
                        >
                            {block.text}
                        </Text>
                    </Pressable>
                );
            }

            case "paragraph":
                return (
                    <RichText
                        selectable
                        spans={block.spans}
                        onLinkPress={onLinkPress}
                        onRefPress={onRefPress}
                        style={[
                            styles.paragraph,
                            {
                                fontSize: 16 * fontScale,
                                lineHeight: 26 * fontScale,
                            },
                        ]}
                    />
                );

            case "quote":
                return (
                    <View style={styles.quote}>
                        <RichText
                            selectable
                            spans={block.spans}
                            onLinkPress={onLinkPress}
                            onRefPress={onRefPress}
                            style={[
                                styles.quoteText,
                                {
                                    fontSize: 16 * fontScale,
                                    lineHeight: 26 * fontScale,
                                },
                            ]}
                        />
                        {!!block.citation && (
                            <Text
                                selectable
                                style={[
                                    styles.quoteCitation,
                                    { fontSize: 13 * fontScale },
                                ]}
                            >
                                — {block.citation}
                            </Text>
                        )}
                    </View>
                );

            case "code":
                return (
                    <View style={styles.codeBlock}>
                        {!!block.language && (
                            <Text style={styles.codeLanguage}>
                                {block.language}
                            </Text>
                        )}
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.codeScroll}
                        >
                            <Text
                                selectable
                                style={[
                                    styles.codeText,
                                    {
                                        fontSize: 13 * fontScale,
                                        lineHeight: 20 * fontScale,
                                    },
                                ]}
                            >
                                {block.code}
                            </Text>
                        </ScrollView>
                    </View>
                );

            case "infobox":
                return (
                    <InfoboxSheet
                        block={block}
                        onLinkPress={onLinkPress}
                        onRefPress={onRefPress}
                        onImagePress={onImagePress}
                        articleTitle={articleTitle}
                    />
                );

            case "list":
                return (
                    <View style={styles.list}>
                        {block.items.map((item, index) => (
                            <View key={index} style={styles.listItem}>
                                <Text style={styles.bullet}>
                                    {block.ordered ? `${index + 1}.` : "•"}
                                </Text>
                                <RichText
                                    selectable
                                    spans={item}
                                    onLinkPress={onLinkPress}
                                    onRefPress={onRefPress}
                                    style={[
                                        styles.paragraph,
                                        {
                                            flex: 1,
                                            marginBottom: 0,
                                            fontSize: 16 * fontScale,
                                            lineHeight: 26 * fontScale,
                                        },
                                    ]}
                                />
                            </View>
                        ))}
                    </View>
                );

            case "image": {
                const rawRatio =
                    block.width && block.height
                        ? block.width / block.height
                        : 3 / 2;
                const ratio = Math.max(0.4, Math.min(2.5, rawRatio));

                return (
                    <View style={styles.figure}>
                        <Pressable onPress={() => openImage(block.src)}>
                            <View style={styles.imageWrapper}>
                                <Image
                                    source={block.src}
                                    style={[
                                        styles.image,
                                        { aspectRatio: ratio },
                                    ]}
                                    contentFit="cover"
                                    transition={200}
                                />
                            </View>
                        </Pressable>
                        {!!block.caption && (
                            <Text selectable style={styles.caption}>
                                {block.caption}
                            </Text>
                        )}
                    </View>
                );
            }

            case "gallery":
                return <GalleryView block={block} onImagePress={openImage} />;

            case "table":
                return (
                    <TableView
                        block={block}
                        onLinkPress={onLinkPress}
                        onRefPress={onRefPress}
                        onImagePress={openImage}
                    />
                );

            default:
                return null;
        }
    },
);

ArticleBlockItem.displayName = "ArticleBlockItem";

const Article = () => {
    const { article, lang } = useLocalSearchParams<{
        article: string;
        lang?: string;
    }>();
    const navigation = useNavigation();
    const preferences = usePreferencesStore();
    const activeLang = lang || preferences.resolvedLanguage || "en";
    const insets = useSafeAreaInsets();
    const { width: screenWidth } = useWindowDimensions();
    const onScroll = useScreenScroll();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const listRef = useRef<LegendListRef>(null);
    const pendingScrollBlockIndexRef = useRef<number | null>(null);
    const headerHeight = useLayoutStore((state) => state.headerHeight);

    const [blocks, setBlocks] = useState<Block[]>([]);
    const [references, setReferences] = useState<Record<string, Span[]>>({});
    const [languages, setLanguages] = useState<ArticleLanguage[]>([]);
    const [collapsedHeadings, setCollapsedHeadings] = useState<Set<number>>(
        () => new Set(),
    );
    const [meta, setMeta] = useState<ArticleMeta | null>(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const isConnected = useNetworkStatus();
    const prevConnectedRef = useRef<boolean | null>(null);

    const fontScale = preferences.fontScale;

    const [previewTitle, setPreviewTitle] = useState<string | null>(null);
    const [activeRef, setActiveRef] = useState<ActiveReference | null>(null);
    const [menuIndex, setMenuIndex] = useState(0);

    const activeMeta = useMemo(
        () => meta ?? (article ? { title: article } : null),
        [meta, article],
    );

    const handleLinkPress = useCallback((title: string) => {
        if (/^https?:\/\//i.test(title)) {
            Linking.openURL(title).catch((err) => {
                console.log("Failed to open external link:", err);
            });
            return;
        }
        setPreviewTitle(title);
    }, []);

    const handleDismissPreview = useCallback(() => {
        setPreviewTitle(null);
    }, []);

    const handleRefPress = useCallback(
        (refId: string, label: string) => {
            setActiveRef({
                id: refId,
                label,
                spans: references[refId],
            });
        },
        [references],
    );

    const handleDismissRef = useCallback(() => {
        setActiveRef(null);
    }, []);

    const handleOpenMenu = useCallback(() => {
        setMenuIndex(1);
    }, []);

    const handleCloseMenu = useCallback(() => {
        setMenuIndex(0);
    }, []);

    const handleScrollToTop = useCallback(() => {
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }, []);

    const handleShare = useCallback(() => {
        if (!activeMeta) return;
        setMenuIndex(0);
        shareArticle(activeMeta, activeLang);
    }, [activeMeta, activeLang]);

    const handleReadOnWikipedia = useCallback(() => {
        if (!activeMeta) return;
        setMenuIndex(0);
        openOnWikipedia(activeMeta, activeLang);
    }, [activeMeta, activeLang]);

    const handleSelectLanguage = useCallback((language: ArticleLanguage) => {
        router.navigate({
            pathname: "/article/[article]",
            params: {
                article: language.title,
                lang: language.lang,
            },
        });
    }, []);

    const handleToggleHeading = useCallback((index: number) => {
        setCollapsedHeadings((prev) => {
            const next = new Set(prev);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    }, []);

    const visibleBlocks = useMemo(() => {
        const result: { block: Block; index: number }[] = [];
        let collapsedLevel: number | null = null;

        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            if (block.type === "heading") {
                if (collapsedLevel !== null) {
                    if (block.level <= collapsedLevel) {
                        collapsedLevel = collapsedHeadings.has(i)
                            ? block.level
                            : null;
                        result.push({ block, index: i });
                    }
                } else {
                    result.push({ block, index: i });
                    if (collapsedHeadings.has(i)) {
                        collapsedLevel = block.level;
                    }
                }
            } else if (collapsedLevel === null) {
                result.push({ block, index: i });
            }
        }

        return result;
    }, [blocks, collapsedHeadings]);

    const scrollToBlockIndex = useCallback(
        (blockIndex: number) => {
            const visibleIndex = visibleBlocks.findIndex(
                (item) => item.index === blockIndex,
            );
            if (visibleIndex < 0) return;

            setTimeout(() => {
                listRef.current?.scrollToIndex({
                    index: visibleIndex,
                    animated: true,
                    viewOffset: headerHeight + 8,
                });
            }, 150);
        },
        [visibleBlocks, headerHeight],
    );

    useEffect(() => {
        const targetBlockIndex = pendingScrollBlockIndexRef.current;
        if (targetBlockIndex === null) return;

        const visibleIndex = visibleBlocks.findIndex(
            (item) => item.index === targetBlockIndex,
        );
        if (visibleIndex < 0) return;

        pendingScrollBlockIndexRef.current = null;
        const timer = setTimeout(() => {
            listRef.current?.scrollToIndex({
                index: visibleIndex,
                animated: true,
                viewOffset: headerHeight + 8,
            });
        }, 150);

        return () => clearTimeout(timer);
    }, [visibleBlocks, headerHeight]);

    const handleSelectHeading = useCallback(
        (heading: TocHeading) => {
            const targetParentIndex =
                heading.level === 2
                    ? heading.blockIndex
                    : heading.parentBlockIndex;

            if (
                targetParentIndex !== null &&
                collapsedHeadings.has(targetParentIndex)
            ) {
                pendingScrollBlockIndexRef.current = heading.blockIndex;
                setCollapsedHeadings((prev) => {
                    const next = new Set(prev);
                    next.delete(targetParentIndex);
                    return next;
                });
                return;
            }

            scrollToBlockIndex(heading.blockIndex);
        },
        [collapsedHeadings, scrollToBlockIndex],
    );

    const extraData = useMemo(
        () => ({
            styles,
            fontScale,
            collapsedHeadings,
            iconColor: colors.textMuted,
        }),
        [styles, fontScale, collapsedHeadings, colors.textMuted],
    );

    const renderItem = useCallback(
        ({ item }: { item: { block: Block; index: number } }) => (
            <ArticleBlockItem
                block={item.block}
                blockIndex={item.index}
                isCollapsed={
                    item.block.type === "heading" &&
                    collapsedHeadings.has(item.index)
                }
                onToggleHeading={handleToggleHeading}
                iconColor={colors.text}
                fontScale={fontScale}
                styles={styles}
                onLinkPress={handleLinkPress}
                onRefPress={handleRefPress}
                onImagePress={openImage}
                articleTitle={activeMeta?.title || article}
            />
        ),
        [
            fontScale,
            styles,
            handleLinkPress,
            handleRefPress,
            handleToggleHeading,
            collapsedHeadings,
            colors.text,
            activeMeta,
            article,
        ],
    );

    const keyExtractor = useCallback(
        (item: { block: Block; index: number }) =>
            `${item.block.type}-${item.index}`,
        [],
    );

    const getItemType = useCallback(
        (item: { block: Block; index: number }) => item.block.type,
        [],
    );

    const headerRightDisabled = loading || !meta;

    useEffect(() => {
        if (activeMeta) {
            navigation.setOptions({
                headerRight: () => (
                    <HeaderRight
                        meta={activeMeta}
                        lang={activeLang}
                        onMorePress={handleOpenMenu}
                        disabled={headerRightDisabled}
                    />
                ),
            });
        }
    }, [
        navigation,
        activeMeta,
        activeLang,
        handleOpenMenu,
        headerRightDisabled,
    ]);

    const loadArticle = useCallback(
        async (forceRefresh = false) => {
            if (!article) return;
            try {
                const data = await getFullArticle(
                    article,
                    forceRefresh,
                    activeLang,
                );

                if (data) {
                    const articleMeta: ArticleMeta = {
                        title: data.title || article,
                        description: data.description,
                        thumbnail: data.thumbnail,
                        heroImage: data.heroImage,
                        heroWidth: data.heroWidth,
                        heroHeight: data.heroHeight,
                    };

                    setMeta(articleMeta);
                    setLanguages(data.languages ?? []);

                    // Track this article in reading history.
                    addToHistory({
                        title: articleMeta.title,
                        thumbnail: articleMeta.thumbnail,
                        readAt: Date.now(),
                        language: activeLang,
                    });

                    let parsed = data.blocks;
                    let parsedRefs = data.references;

                    if ((!parsed || !parsedRefs) && data.html) {
                        const result = parseArticleContent(data.html, {
                            hasHeroImage: !!articleMeta.heroImage,
                        });
                        parsed = result.blocks;
                        parsedRefs = result.references;
                        useArticleCacheStore.getState().setCachedArticle(
                            article,
                            {
                                ...data,
                                blocks: parsed,
                                references: parsedRefs,
                            },
                            activeLang,
                        );
                    }

                    if (parsed && parsedRefs) {
                        const initialCollapsed = new Set<number>();
                        for (let i = 0; i < parsed.length; i++) {
                            const b = parsed[i];
                            if (b.type === "heading" && b.level === 2) {
                                initialCollapsed.add(i);
                            }
                        }
                        setBlocks(parsed);
                        setReferences(parsedRefs);
                        setCollapsedHeadings(initialCollapsed);
                    }
                }
            } catch (error) {
                console.log("Failed to load article:", error);
                toast.error(
                    "Failed to Load Article",
                    "Please check your connection and try again.",
                );
            } finally {
                setLoading(false);
            }
        },
        [article, activeLang],
    );

    useEffect(() => {
        let cancelled = false;
        const frameId = requestAnimationFrame(() => {
            if (!cancelled) {
                void loadArticle();
            }
        });
        return () => {
            cancelled = true;
            cancelAnimationFrame(frameId);
        };
    }, [loadArticle]);

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);

        try {
            await loadArticle(true);
        } finally {
            setRefreshing(false);
        }
    }, [loadArticle]);

    // Refetch when internet arrives
    useEffect(() => {
        if (prevConnectedRef.current === false && isConnected === true) {
            setLoading(true);
            loadArticle(true);
        }
        prevConnectedRef.current = isConnected;
    }, [isConnected, loadArticle]);

    if (loading) {
        return <ArticleSkeleton />;
    }

    if (!meta && blocks.length === 0) {
        if (!isConnected) {
            return (
                <View style={styles.container}>
                    <NoInternetView
                        onRetry={() => {
                            setLoading(true);
                            loadArticle(true);
                        }}
                    />
                </View>
            );
        }

        return (
            <View style={styles.container}>
                <NoInternetView
                    iconName="file-warning-line"
                    title="Article Unavailable"
                    description="We couldn't load this article. Please check the title or try again later."
                    onRetry={() => {
                        setLoading(true);
                        loadArticle(true);
                    }}
                />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <AnimatedLegendList
                ref={listRef}
                data={visibleBlocks}
                extraData={extraData}
                keyExtractor={keyExtractor}
                getItemType={getItemType}
                renderItem={renderItem}
                contentContainerStyle={[
                    styles.content,
                    { paddingBottom: insets.bottom + 96 },
                    // With no hero image the title would sit under the transparent
                    // header, so push the content below it. Keep it immersive when
                    // there is a hero image.
                    !meta?.heroImage && { paddingTop: headerHeight + 8 },
                ]}
                onScroll={onScroll}
                scrollEventThrottle={16}
                drawDistance={1500}
                estimatedItemSize={55}
                recycleItems
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.text}
                        colors={[colors.text]}
                        progressBackgroundColor={colors.surface}
                        progressViewOffset={75}
                    />
                }
                ListHeaderComponent={
                    meta ? (
                        <View style={styles.header}>
                            {!!meta.heroImage &&
                                (() => {
                                    const heroAspectRatio =
                                        meta.heroWidth && meta.heroHeight
                                            ? meta.heroWidth / meta.heroHeight
                                            : 3 / 2;
                                    const heroExceedsMaxHeight =
                                        screenWidth / heroAspectRatio >
                                        MAX_HERO_HEIGHT;

                                    return (
                                        <Pressable
                                            onPress={() =>
                                                openImage(meta.heroImage!)
                                            }
                                        >
                                            <Image
                                                source={meta.heroImage}
                                                style={[
                                                    styles.hero,
                                                    heroExceedsMaxHeight
                                                        ? {
                                                              height: MAX_HERO_HEIGHT,
                                                          }
                                                        : {
                                                              aspectRatio:
                                                                  heroAspectRatio,
                                                          },
                                                ]}
                                                contentFit="cover"
                                                transition={200}
                                            />
                                        </Pressable>
                                    );
                                })()}

                            <Text
                                selectable
                                style={[
                                    fraunces,
                                    styles.title,
                                    meta?.heroImage && { marginTop: 20 },
                                ]}
                            >
                                {meta.title}
                            </Text>

                            {!!meta.description && (
                                <Text selectable style={styles.description}>
                                    {meta.description}
                                </Text>
                            )}

                            <View style={styles.divider} />
                        </View>
                    ) : undefined
                }
            />

            <ArticlePreviewSheet
                title={previewTitle}
                lang={activeLang}
                onDismiss={handleDismissPreview}
            />

            <ReferenceSheet
                activeRef={activeRef}
                onDismiss={handleDismissRef}
                onLinkPress={handleLinkPress}
                onRefPress={handleRefPress}
            />

            <ModalBottomSheet
                detents={[0, "content"]}
                index={menuIndex}
                onIndexChange={setMenuIndex}
                onCloseRequest={handleCloseMenu}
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
                        styles.menuSheetContent,
                        { paddingBottom: insets.bottom + 16 },
                    ]}
                >
                    <Pressable
                        style={({ pressed }) => [
                            styles.menuSheetOption,
                            pressed && styles.menuSheetOptionPressed,
                        ]}
                        onPress={handleShare}
                    >
                        <RemixIcon
                            name="share-line"
                            size={20}
                            color={colors.text}
                            fallback={null}
                        />
                        <Text style={styles.menuSheetOptionText}>
                            Share article
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.menuSheetOption,
                            pressed && styles.menuSheetOptionPressed,
                        ]}
                        onPress={handleReadOnWikipedia}
                    >
                        <RemixIcon
                            name="external-link-line"
                            size={20}
                            color={colors.text}
                            fallback={null}
                        />
                        <Text style={styles.menuSheetOptionText}>
                            Read article on Wikipedia
                        </Text>
                    </Pressable>
                </View>
            </ModalBottomSheet>
            <ArticleToolbarPill
                blocks={blocks}
                languages={languages}
                onScrollToTop={handleScrollToTop}
                onSelectHeading={handleSelectHeading}
                onSelectLanguage={handleSelectLanguage}
            />
        </View>
    );
};

export default Article;

const styles = StyleSheet.create({
    headerRightButton: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 100,
    },

    headerRightButtonPressed: {
        filter: "brightness(0.9)",
        transform: [{ scale: 0.98 }],
    },
});

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.background,
        },

        loader: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: colors.background,
        },

        content: {
            paddingBottom: 48,
        },

        header: {
            marginBottom: 8,
        },

        hero: {
            width: "100%",
            backgroundColor: colors.backgroundMuted,
        },

        title: {
            fontSize: 34,
            color: colors.text,
            paddingHorizontal: 16,
        },

        description: {
            fontSize: 16,
            fontFamily: "DMSans-Medium",
            color: colors.textMuted,
            paddingHorizontal: 16,
            marginTop: 8,
        },

        divider: {
            height: 2,
            backgroundColor: colors.border,
            borderRadius: 99,
            marginTop: 20,
            marginHorizontal: 16,
        },

        headingRow: {
            width: "100%",
            flexDirection: "row",
            alignItems: "center",
            // justifyContent: "space-between",
            gap: 12,
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: colors.background,
        },

        headingPressed: {
            backgroundColor: colors.backgroundMuted,
        },

        headingText: {
            flexShrink: 1,
            color: colors.text,
        },

        heading2: {
            marginBottom: 12,
        },

        heading3: {
            marginTop: 20,
            marginBottom: 10,
        },

        heading4: {
            marginTop: 18,
            marginBottom: 8,
        },

        heading5: {
            marginTop: 14,
            marginBottom: 6,
        },

        paragraph: {
            fontFamily: "DMSans-Regular",
            color: colors.text,
            marginBottom: 16,
            paddingHorizontal: 16,
        },

        quote: {
            marginHorizontal: 16,
            marginVertical: 12,
            paddingLeft: 14,
            borderLeftWidth: 3,
            borderLeftColor: colors.accent,
        },

        quoteText: {
            fontFamily: "DMSans-Regular",
            fontStyle: "italic",
            color: colors.text,
        },

        quoteCitation: {
            fontFamily: "DMSans-Medium",
            color: colors.textMuted,
            marginTop: 6,
        },

        codeBlock: {
            marginHorizontal: 16,
            marginVertical: 12,
            backgroundColor: colors.surface,
            borderRadius: 14,
            padding: 14,
        },

        codeLanguage: {
            fontSize: 11,
            fontFamily: "DMSans-Bold",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 6,
        },

        codeScroll: {
            flexGrow: 1,
        },

        codeText: {
            fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
            color: colors.text,
        },

        list: {
            paddingHorizontal: 16,
            marginBottom: 16,
            gap: 8,
        },

        listItem: {
            flexDirection: "row",
            gap: 10,
        },

        bullet: {
            fontFamily: "DMSans-SemiBold",
            color: colors.textSecondary,
            fontSize: 16,
            lineHeight: 28,
        },

        figure: {
            marginVertical: 14,
            paddingHorizontal: 16,
        },

        imageWrapper: {
            borderRadius: 20,
            overflow: "hidden",
            backgroundColor: colors.backgroundMuted,
        },

        image: {
            width: "100%",
            backgroundColor: colors.backgroundMuted,
        },

        caption: {
            fontSize: 13,
            fontFamily: "DMSans-Regular",
            color: colors.textMuted,
            marginTop: 8,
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

        menuSheetContent: {
            padding: 16,
            gap: 4,
        },

        menuSheetOption: {
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            padding: 14,
            borderRadius: 999,
        },

        menuSheetOptionPressed: {
            backgroundColor: colors.surfaceMuted,
        },

        menuSheetOptionText: {
            fontSize: 16,
            fontFamily: "DMSans-Medium",
            color: colors.text,
        },
    });
