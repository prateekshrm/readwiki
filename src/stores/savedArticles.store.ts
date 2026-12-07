import db from "@/services/database";
import { toast } from "@/stores/toast.store";
import { create } from "zustand";

// Shape of a single saved article. We store only title + thumbnail
// (no description) to keep the data lean.
export type SavedArticle = {
    title: string;
    thumbnail?: string;
    savedAt: number;
    language?: string;
};

export interface SavedArticlesState {
    articles: SavedArticle[];
    isArticleSaved: (title: string, language?: string) => boolean;
    saveArticle: (article: SavedArticle) => void;
    removeArticle: (title: string, language?: string) => void;
    toggleSavedArticle: (article: SavedArticle) => void;
    clearSavedArticles: () => void;
}

const loadInitialSavedArticles = (): SavedArticle[] => {
    try {
        const rows = db.getAllSync<{
            title: string;
            thumbnail: string | null;
            savedAt: number;
            language: string;
        }>(
            "SELECT title, thumbnail, saved_at as savedAt, language FROM saved_articles ORDER BY saved_at DESC",
        );

        return rows.map((row) => ({
            title: row.title,
            thumbnail: row.thumbnail ?? undefined,
            savedAt: row.savedAt,
            language: row.language || undefined,
        }));
    } catch (error) {
        console.warn("Failed to load saved articles from database:", error);
        return [];
    }
};

export const useSavedArticlesStore = create<SavedArticlesState>((set, get) => ({
    articles: loadInitialSavedArticles(),

    isArticleSaved: (title: string, language?: string) => {
        const lang = language ?? "";
        return get().articles.some(
            (article) =>
                article.title === title && (article.language ?? "") === lang,
        );
    },

    saveArticle: (article: SavedArticle) => {
        if (get().isArticleSaved(article.title, article.language)) {
            return;
        }

        const lang = article.language ?? "";

        try {
            db.runSync(
                "INSERT OR REPLACE INTO saved_articles (title, thumbnail, saved_at, language) VALUES (?, ?, ?, ?)",
                [
                    article.title,
                    article.thumbnail ?? null,
                    article.savedAt,
                    lang,
                ],
            );
        } catch (error) {
            console.warn("Failed to save article to database:", error);
        }

        const normalizedArticle: SavedArticle = {
            ...article,
            language: lang || undefined,
        };

        // Newest saved articles go to the top of the list.
        set((state) => ({
            articles: [normalizedArticle, ...state.articles],
        }));
    },

    removeArticle: (title: string, language?: string) => {
        const lang = language ?? "";

        try {
            db.runSync(
                "DELETE FROM saved_articles WHERE title = ? AND language = ?",
                [title, lang],
            );
        } catch (error) {
            console.warn("Failed to remove article from database:", error);
        }

        set((state) => ({
            articles: state.articles.filter(
                (article) =>
                    !(
                        article.title === title &&
                        (article.language ?? "") === lang
                    ),
            ),
        }));
    },

    toggleSavedArticle: (article: SavedArticle) => {
        if (get().isArticleSaved(article.title, article.language)) {
            get().removeArticle(article.title, article.language);
            toast.show("Removed from Saved", article.title, "bookmark-line");
        } else {
            get().saveArticle(article);
            toast.show("Article Saved", article.title, "bookmark-fill");
        }
    },

    clearSavedArticles: () => {
        try {
            db.runSync("DELETE FROM saved_articles");
        } catch (error) {
            console.warn("Failed to clear saved articles in database:", error);
        }

        set({ articles: [] });
        toast.show("Saved Articles Cleared", undefined, "bookmark-2-line");
    },
}));

// Returns the full saved list and re-renders on change.
export const useSavedArticles = () =>
    useSavedArticlesStore((state) => state.articles);

// Returns whether a single article is saved and re-renders on change.
export const useIsSaved = (title: string, language?: string) => {
    const lang = language ?? "";
    return useSavedArticlesStore((state) =>
        state.articles.some(
            (article) =>
                article.title === title && (article.language ?? "") === lang,
        ),
    );
};

// Standalone actions and helper functions
export const isArticleSaved = (title: string, language?: string) =>
    useSavedArticlesStore.getState().isArticleSaved(title, language);

export const saveArticle = (article: SavedArticle) =>
    useSavedArticlesStore.getState().saveArticle(article);

export const removeArticle = (title: string, language?: string) =>
    useSavedArticlesStore.getState().removeArticle(title, language);

export const toggleSavedArticle = (article: SavedArticle) =>
    useSavedArticlesStore.getState().toggleSavedArticle(article);

export const clearSavedArticles = () =>
    useSavedArticlesStore.getState().clearSavedArticles();

export const getSavedArticles = () => useSavedArticlesStore.getState().articles;
