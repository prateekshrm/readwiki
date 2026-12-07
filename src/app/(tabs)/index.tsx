import ArticleCard from "@/components/ArticleCard";
import Button from "@/components/Button";
import DidYouKnowCard from "@/components/DidYouKnowCard";
import { useScreenScroll } from "@/components/HeaderScroll";
import HomeSkeleton from "@/components/HomeSkeleton";
import NewsStory from "@/components/NewsStory";
import NoInternetView from "@/components/NoInternetView";
import OnThisDayEvent from "@/components/OnThisDayEvent";
import SectionButton from "@/components/SectionButton";
import { ThemeColors } from "@/constants/Colors";
import { fraunces } from "@/constants/Typography";
import useNetworkStatus from "@/hooks/useNetworkStatus";
import { useTheme } from "@/hooks/useTheme";
import { getFeaturedData } from "@/services/wikipedia";
import { useArticleCacheStore } from "@/stores/articleCache.store";
import { useLayoutStore } from "@/stores/layout.store";
import {
    getPreferences,
    usePreferencesStore,
} from "@/stores/preferences.store";
import { toast } from "@/stores/toast.store";
import { stripHtml } from "@/utils/html";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { router, useScrollToTop } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Pressable,
    RefreshControl,
    ScrollViewInstance,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Animated from "react-native-reanimated";
import RemixIcon from "react-native-remix-icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TodaysDate } from "../on-this-day";

const Home = () => {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const tabBarHeight = useLayoutStore((state) => state.tabBarHeight);
    const headerHeight = useLayoutStore((state) => state.headerHeight);

    const scrollViewRef = useRef<ScrollViewInstance>(null);
    useScrollToTop(scrollViewRef);

    const featuredData = useArticleCacheStore((state) => state.featuredData);

    const featuredArticle = featuredData?.tfa ?? null;
    const trendingArticles = useMemo(
        () => featuredData?.mostread?.articles.slice(0, 3) || [],
        [featuredData],
    );
    const imageOfTheDay = featuredData?.image ?? null;
    const news = useMemo(
        () => featuredData?.news?.slice(0, 3) || [],
        [featuredData],
    );
    const onThisDayArticles = useMemo(
        () => featuredData?.onthisday?.slice(0, 3) || [],
        [featuredData],
    );
    const facts = useMemo(
        () => featuredData?.dyk?.slice(0, 3) || [],
        [featuredData],
    );

    const language = usePreferencesStore((state) => state.resolvedLanguage);
    const [prevLanguage, setPrevLanguage] = useState(language);
    const [loading, setLoading] = useState(!featuredData);
    const [refreshing, setRefreshing] = useState(false);

    if (language !== prevLanguage) {
        setPrevLanguage(language);
        setLoading(true);
    }

    const isConnected = useNetworkStatus();
    const prevConnectedRef = useRef<boolean | null>(null);

    const loadData = useCallback(async () => {
        try {
            await getFeaturedData();
        } catch (error) {
            console.error(error);
            toast.error("Failed to Load", "Could not load featured articles.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!featuredData) {
            loadData();
        } else {
            setLoading(false);
        }
    }, [loadData, featuredData]);

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);

        try {
            await getFeaturedData();
        } catch (error) {
            console.error(error);
            toast.error(
                "Couldn't Refresh",
                "Failed to load featured articles.",
            );
        } finally {
            setRefreshing(false);
        }
    }, []);

    // Refetch when internet arrives
    useEffect(() => {
        if (prevConnectedRef.current === false && isConnected === true) {
            if (!featuredData) {
                setLoading(true);
            }
            getFeaturedData().finally(() => setLoading(false));
        }
        prevConnectedRef.current = isConnected;
    }, [isConnected, featuredData]);

    const insets = useSafeAreaInsets();

    const hasData = Boolean(
        featuredArticle ||
        trendingArticles.length > 0 ||
        imageOfTheDay?.thumbnail?.source ||
        news.length > 0 ||
        onThisDayArticles.length > 0 ||
        facts.length > 0,
    );

    // Keep the header solid when a full-bleed featured article is shown;
    // otherwise let the ScrollView drive the header transition.
    const onScroll = useScreenScroll({
        solid: Boolean(featuredArticle) && !loading && hasData,
    });

    if (loading) {
        return <HomeSkeleton />;
    }

    if (!hasData) {
        if (!isConnected) {
            return (
                <View style={styles.container}>
                    <NoInternetView
                        onRetry={() => {
                            setLoading(true);
                            loadData();
                        }}
                    />
                </View>
            );
        }

        return (
            <View style={styles.container}>
                <NoInternetView
                    iconName="refresh-line"
                    title="Couldn't Load Feed"
                    description="Something went wrong while fetching the latest content. Please try again."
                    onRetry={() => {
                        setLoading(true);
                        loadData();
                    }}
                />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Animated.ScrollView
                ref={scrollViewRef}
                onScroll={onScroll}
                contentContainerStyle={[
                    styles.sectionContainer,
                    !featuredArticle && { paddingTop: headerHeight + 16 },
                    {
                        paddingBottom: tabBarHeight + 16,
                    },
                ]}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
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
            >
                {featuredArticle && (
                    <View style={styles.featuredCard}>
                        <Image
                            source={
                                featuredArticle?.thumbnail?.source
                                    ? featuredArticle.thumbnail.source
                                    : require("../../../assets/fallback.jpg")
                            }
                            style={styles.featuredCardImage}
                            contentFit="cover"
                            blurRadius={
                                featuredArticle?.thumbnail?.source ? 0 : 100
                            }
                        />
                        <LinearGradient
                            colors={["rgba(0,0,0,0.45)", "transparent"]}
                            style={styles.featuredCardTopGradient}
                        />

                        <LinearGradient
                            colors={[
                                "transparent",
                                "rgba(0,0,0,0.4)",
                                "rgba(0,0,0,0.9)",
                            ]}
                            locations={[0, 0.5, 1]}
                            style={styles.featuredCardOverlay}
                        />

                        <View style={styles.featuredCardContent}>
                            <View style={styles.featuredCardBadge}>
                                <RemixIcon
                                    name="star-fill"
                                    size={12}
                                    color="#FFFFFF"
                                    fallback={null}
                                />
                                <Text style={styles.featuredCardBadgeText}>
                                    Featured Article
                                </Text>
                            </View>

                            <Text
                                style={[fraunces, styles.featuredCardTitle]}
                                numberOfLines={2}
                            >
                                {featuredArticle?.normalizedtitle ??
                                    featuredArticle?.titles.normalized}
                            </Text>

                            {!!featuredArticle?.extract && (
                                <Text
                                    style={styles.featuredCardDescription}
                                    numberOfLines={4}
                                >
                                    {featuredArticle.extract == ""
                                        ? featuredArticle.description
                                        : featuredArticle.extract}
                                </Text>
                            )}
                            <View style={{ alignItems: "flex-start" }}>
                                <Button
                                    text="Read More"
                                    iconName="arrow-right-s-line"
                                    variant="primary"
                                    mode="light"
                                    onPress={() =>
                                        router.navigate({
                                            pathname: "/article/[article]",
                                            params: {
                                                article: featuredArticle?.title,
                                            },
                                        })
                                    }
                                />
                            </View>
                        </View>
                    </View>
                )}
                {trendingArticles.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionTitleContainer}>
                            <Text style={[fraunces, styles.sectionTitle]}>
                                Trending
                            </Text>
                        </View>
                        <View style={styles.sectionContent}>
                            {trendingArticles.map(
                                (item: any, index: number) => {
                                    const history = item.view_history;
                                    const lastDateViews =
                                        history.at(-1)?.views ?? 0;
                                    const secondLastDateViews =
                                        history.at(-2)?.views ?? 0;
                                    const tagIcon =
                                        history.length < 2
                                            ? undefined
                                            : lastDateViews >
                                                secondLastDateViews
                                              ? "arrow-right-up-line"
                                              : lastDateViews <
                                                  secondLastDateViews
                                                ? "arrow-right-down-line"
                                                : undefined;

                                    return (
                                        <ArticleCard
                                            key={item.titles.normalized + index}
                                            tag={`${new Intl.NumberFormat(
                                                "en",
                                                {
                                                    notation: "compact",
                                                },
                                            ).format(item.views)} views`}
                                            tagIcon={tagIcon}
                                            title={item.titles.normalized}
                                            subtitle={item.extract}
                                            image={item.thumbnail?.source}
                                            onPress={() =>
                                                router.navigate({
                                                    pathname:
                                                        "/article/[article]",
                                                    params: {
                                                        article:
                                                            item.titles
                                                                .normalized,
                                                    },
                                                })
                                            }
                                        />
                                    );
                                },
                            )}
                        </View>

                        <SectionButton
                            text="More Trending Articles"
                            onPress={() => router.navigate("/trending")}
                        />
                    </View>
                )}
                {news.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionTitleContainer}>
                            <Text style={[fraunces, styles.sectionTitle]}>
                                In the News
                            </Text>
                        </View>
                        <View style={styles.sectionContent}>
                            {news.map((item: any, index: number) => {
                                const article = item.links?.[0];

                                return (
                                    <NewsStory
                                        key={`${item.story}-${index}`}
                                        story={stripHtml(item.story)}
                                        image={article?.thumbnail?.source}
                                        links={item.links}
                                    />
                                );
                            })}
                        </View>

                        <SectionButton
                            text="More News"
                            onPress={() => router.navigate("/news")}
                        />
                    </View>
                )}
                {imageOfTheDay && (
                    <View style={styles.section}>
                        <View style={styles.sectionTitleContainer}>
                            <Text style={[fraunces, styles.sectionTitle]}>
                                Image of the Day
                            </Text>
                        </View>
                        <Pressable
                            style={({ pressed }) => [
                                styles.imageCard,
                                pressed && styles.cardPressed,
                            ]}
                            onPress={() => {
                                router.navigate({
                                    pathname: "/image/[image]",
                                    params: {
                                        image: imageOfTheDay.thumbnail.source,
                                    },
                                });
                            }}
                        >
                            <Image
                                source={imageOfTheDay.thumbnail?.source}
                                style={styles.imageCardImage}
                                contentFit="cover"
                            />

                            <LinearGradient
                                colors={["transparent", "rgba(0,0,0,0.9)"]}
                                locations={[0.25, 1]}
                                style={styles.overlayGradient}
                            />

                            <View style={styles.imageCardContent}>
                                {!!imageOfTheDay.description?.text && (
                                    <Text
                                        style={[
                                            fraunces,
                                            styles.imageCardCaption,
                                        ]}
                                        numberOfLines={3}
                                    >
                                        {imageOfTheDay.description.text}
                                    </Text>
                                )}

                                {!!imageOfTheDay.artist?.text && (
                                    <View style={styles.imageCardByline}>
                                        <RemixIcon
                                            name="camera-3-line"
                                            size={14}
                                            color="rgba(255,255,255,0.85)"
                                            fallback={null}
                                        />
                                        <Text
                                            style={styles.imageCardAuthor}
                                            numberOfLines={1}
                                        >
                                            {imageOfTheDay.artist.text}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </Pressable>
                    </View>
                )}
                {facts.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionTitleContainer}>
                            <Text style={[fraunces, styles.sectionTitle]}>
                                Did You Know?
                            </Text>
                        </View>
                        <View style={styles.sectionContent}>
                            {facts.map((item: any, index: number) => {
                                return (
                                    <DidYouKnowCard
                                        html={item.html}
                                        text={item.text}
                                        key={index}
                                    />
                                );
                            })}
                        </View>

                        <SectionButton
                            text="More Did You Know"
                            onPress={() => router.navigate("/did-you-know")}
                        />
                    </View>
                )}
                {onThisDayArticles.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionTitleContainer}>
                            <Text style={[fraunces, styles.sectionTitle]}>
                                On This Day
                            </Text>
                            <TodaysDate />
                        </View>
                        <View style={styles.sectionContent}>
                            {onThisDayArticles.map(
                                (item: any, index: number) => {
                                    return (
                                        <OnThisDayEvent
                                            key={`${item.year}-${index}`}
                                            year={item.year}
                                            text={item.text}
                                            pages={item.pages}
                                            isFirst={index === 0}
                                            isLast={
                                                index ===
                                                onThisDayArticles.length - 1
                                            }
                                            onPressPage={(article) => {
                                                const target =
                                                    article?.normalizedtitle ||
                                                    article?.title;
                                                if (target) {
                                                    router.navigate({
                                                        pathname:
                                                            "/article/[article]",
                                                        params: {
                                                            article: target,
                                                        },
                                                    });
                                                }
                                            }}
                                        />
                                    );
                                },
                            )}
                        </View>

                        <SectionButton
                            text="More On This Day"
                            onPress={() => router.navigate("/on-this-day")}
                        />
                    </View>
                )}

                <View style={styles.footer}>
                    <Text style={styles.footerText}>
                        All articles and images are sourced from{" "}
                        <Text
                            style={styles.footerLink}
                            onPress={() =>
                                Linking.openURL(
                                    `https://${getPreferences().resolvedLanguage || "en"}.wikipedia.org`,
                                )
                            }
                        >
                            Wikipedia
                        </Text>{" "}
                        and Wikimedia Commons, available under their free
                        license.
                    </Text>
                    <Text style={styles.footerText}>
                        ReadWiki is independent from Wikipedia and is not
                        affiliated with or endorsed by the Wikimedia Foundation.
                    </Text>
                </View>
            </Animated.ScrollView>
        </View>
    );
};

export default Home;

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        container: {
            position: "relative",
            flex: 1,
            gap: 32,
            backgroundColor: colors.background,
        },

        loaderContainer: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: colors.background,
        },

        loadingText: {
            marginTop: 12,
            color: colors.textSecondary,
            fontSize: 14,
            fontFamily: "DMSans-Medium",
        },

        sectionContainer: {
            display: "flex",
            flexDirection: "column",
            gap: 54,
        },

        featuredCard: {
            height: 560,
            overflow: "hidden",
            backgroundColor: colors.surface,
            position: "relative",
        },

        featuredCardImage: {
            ...StyleSheet.absoluteFill,
        },

        featuredCardTopGradient: {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "25%",
        },

        featuredCardOverlay: {
            ...StyleSheet.absoluteFill,
        },

        featuredCardContent: {
            flex: 1,
            justifyContent: "flex-end",
            gap: 10,
            padding: 16,
            paddingBottom: 32,
        },

        featuredCardBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            alignSelf: "flex-start",
            backgroundColor: "rgba(0,0,0,0.35)",
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            marginBottom: 2,
        },

        featuredCardBadgeText: {
            textTransform: "uppercase",
            fontSize: 12,
            lineHeight: 14,
            letterSpacing: 1.2,
            fontFamily: "DMSans-SemiBold",
            color: "rgba(255,255,255,0.95)",
        },

        featuredCardTitle: {
            fontSize: 32,
            lineHeight: 38,
            letterSpacing: -0.5,
            color: "#FFFFFF",
        },

        featuredCardDescription: {
            fontSize: 14,
            lineHeight: 21,
            fontFamily: "DMSans-Medium",
            marginBottom: 8,
            color: "rgba(255,255,255,0.85)",
        },

        featuredCardButton: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: colors.surface,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            alignSelf: "flex-start",
        },

        featuredCardButtonText: {
            fontSize: 16,
            fontFamily: "DMSans-SemiBold",
            color: colors.text,
        },

        imageCard: {
            borderRadius: 20,
            overflow: "hidden",
            backgroundColor: colors.backgroundMuted,
            marginTop: 12,
            marginHorizontal: 16,
            height: 300,
        },

        cardPressed: {
            filter: "brightness(0.8)",
        },

        imageCardImage: {
            width: "100%",
            height: "100%",
            ...StyleSheet.absoluteFill,
        },

        imageCardContent: {
            flex: 1,
            justifyContent: "flex-end",
            padding: 16,
            gap: 10,
        },

        imageCardCaption: {
            fontSize: 18,
            lineHeight: 24,
            color: "#FFFFFF",
        },

        imageCardByline: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
        },

        imageCardAuthor: {
            flex: 1,
            fontSize: 13,
            fontFamily: "DMSans-Medium",
            color: "rgba(255,255,255,0.85)",
        },

        section: {
            // padding: 16,
        },

        sectionTitleContainer: {
            paddingHorizontal: 16,
            marginBottom: 12,
        },

        sectionTitle: {
            fontSize: 28,
            color: colors.text,
        },

        otdSectionDate: {
            paddingVertical: 6,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: colors.backgroundMuted,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            alignSelf: "flex-start",
            marginTop: 8,
        },

        otdSectionDateText: {
            fontSize: 14,
            fontFamily: "DMSans-Medium",
            color: colors.text,
        },

        sectionContent: {
            // gap: 10,
        },
        overlayGradient: {
            height: "50%",
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
        },
        footer: {
            paddingHorizontal: 16,
            gap: 8,
        },
        footerText: {
            fontSize: 12,
            lineHeight: 18,
            fontFamily: "DMSans-Regular",
            color: colors.textMuted,
            textAlign: "center",
        },
        footerLink: {
            color: colors.textSecondary,
            fontFamily: "DMSans-Medium",
            textDecorationLine: "underline",
        },
    });
