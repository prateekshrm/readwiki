import { openDatabaseSync } from "expo-sqlite";

// A shared SQLite database for all app data that needs structured storage
// (saved articles, reading history, etc.). We open it synchronously at
// module-init time so every service can read from it immediately.

const db = openDatabaseSync("readwiki.db");

// Create tables if they don't already exist.
db.execSync(`
    CREATE TABLE IF NOT EXISTS saved_articles (
        title TEXT NOT NULL,
        thumbnail TEXT,
        saved_at INTEGER NOT NULL,
        language TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (title, language)
    );

    CREATE TABLE IF NOT EXISTS article_history (
        title TEXT NOT NULL,
        thumbnail TEXT,
        read_at INTEGER NOT NULL,
        language TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (title, language)
    );
`);

// Migrate existing tables created before the `language` column existed so
// articles with the same title in different languages can coexist and reopen
// in their original Wikipedia edition.
const ensureLanguageColumn = (
    table: "saved_articles" | "article_history",
    timestampColumn: "saved_at" | "read_at",
) => {
    const columns = db.getAllSync<{ name: string }>(
        `PRAGMA table_info(${table})`,
    );
    if (columns.some((col) => col.name === "language")) {
        return;
    }

    const tempTable = `${table}_new`;
    db.withTransactionSync(() => {
        db.execSync(`
            CREATE TABLE ${tempTable} (
                title TEXT NOT NULL,
                thumbnail TEXT,
                ${timestampColumn} INTEGER NOT NULL,
                language TEXT NOT NULL DEFAULT '',
                PRIMARY KEY (title, language)
            );
            INSERT OR REPLACE INTO ${tempTable} (title, thumbnail, ${timestampColumn}, language)
            SELECT title, thumbnail, ${timestampColumn}, '' FROM ${table};
            DROP TABLE ${table};
            ALTER TABLE ${tempTable} RENAME TO ${table};
        `);
    });
};

ensureLanguageColumn("saved_articles", "saved_at");
ensureLanguageColumn("article_history", "read_at");

export default db;
