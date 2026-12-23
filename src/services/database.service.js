const fs = require("node:fs");
const path = require("node:path");
const session = require("express-session");
const Database = require("better-sqlite3");

function openDatabase(filename) {
    const publicDirectory = fs.realpathSync(
        path.resolve(__dirname, "../../public")
    );
    const requestedFilename = path.resolve(filename);
    const requestedRelativePath = path.relative(
        publicDirectory,
        requestedFilename
    );
    if (
        requestedRelativePath === "" ||
        (requestedRelativePath !== ".." &&
            !requestedRelativePath.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(requestedRelativePath))
    ) {
        throw new Error("Session database must not be inside the public directory.");
    }

    const directory = path.dirname(requestedFilename);
    const directoryExisted = fs.existsSync(directory);
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    if (directoryExisted && (fs.statSync(directory).mode & 0o077) !== 0) {
        throw new Error("Session database directory permissions must be restricted to its owner.");
    }

    const realDirectory = fs.realpathSync(directory);
    filename = path.join(realDirectory, path.basename(requestedFilename));

    if (fs.existsSync(filename)) {
        if (fs.lstatSync(filename).isSymbolicLink()) {
            throw new Error("Session database must not be a symbolic link.");
        }

        filename = fs.realpathSync(filename);
    }

    const relativeToPublic = path.relative(publicDirectory, filename);
    if (
        relativeToPublic === "" ||
        (relativeToPublic !== ".." &&
            !relativeToPublic.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(relativeToPublic))
    ) {
        throw new Error("Session database must not be inside the public directory.");
    }

    const previousUmask = process.umask(0o077);
    let database;
    try {
        database = new Database(filename);
    } finally {
        process.umask(previousUmask);
    }

    fs.chmodSync(filename, 0o600);
    database.pragma("journal_mode = WAL");
    database.pragma("foreign_keys = ON");
    database.pragma("busy_timeout = 5000");
    database.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
            sid TEXT PRIMARY KEY,
            sess TEXT NOT NULL,
            expires INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires);
        CREATE TABLE IF NOT EXISTS encrypted_tokens (
            session_id TEXT PRIMARY KEY,
            iv TEXT NOT NULL,
            ciphertext TEXT NOT NULL,
            auth_tag TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (session_id) REFERENCES sessions(sid) ON DELETE CASCADE
        );
        DELETE FROM encrypted_tokens
        WHERE session_id IN (SELECT sid FROM sessions WHERE expires <= ${Date.now()});
        DELETE FROM sessions WHERE expires <= ${Date.now()};
    `);

    return database;
}

class SqliteSessionStore extends session.Store {
    constructor(database, maxAgeMs) {
        super();
        this.database = database;
        this.maxAgeMs = maxAgeMs;
        this.getStatement = database.prepare(
            "SELECT sess, expires FROM sessions WHERE sid = ?"
        );
        this.setStatement = database.prepare(
            `INSERT INTO sessions (sid, sess, expires) VALUES (?, ?, ?)
             ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires`
        );
        this.touchStatement = database.prepare(
            "UPDATE sessions SET expires = ? WHERE sid = ?"
        );
        this.cleanupStatement = database.prepare(
            "DELETE FROM sessions WHERE expires <= ?"
        );
    }

    get(sessionId, callback) {
        try {
            const row = this.getStatement.get(sessionId);
            if (!row || row.expires <= Date.now()) {
                if (row) {
                    this.destroy(sessionId, callback);
                    return;
                }

                callback(null, null);
                return;
            }

            callback(null, JSON.parse(row.sess));
        } catch (error) {
            callback(error);
        }
    }

    set(sessionId, value, callback = () => {}) {
        try {
            this.setStatement.run(
                sessionId,
                JSON.stringify(value),
                this.expiry(value)
            );
            this.cleanupStatement.run(Date.now());
            callback(null);
        } catch (error) {
            callback(error);
        }
    }

    touch(sessionId, value, callback = () => {}) {
        try {
            this.touchStatement.run(this.expiry(value), sessionId);
            this.cleanupStatement.run(Date.now());
            callback(null);
        } catch (error) {
            callback(error);
        }
    }

    destroy(sessionId, callback = () => {}) {
        try {
            this.database
                .prepare("DELETE FROM sessions WHERE sid = ?")
                .run(sessionId);
            callback(null);
        } catch (error) {
            callback(error);
        }
    }

    expiry(value) {
        const cookieExpiry = value.cookie?.expires
            ? new Date(value.cookie.expires).getTime()
            : undefined;

        return Number.isFinite(cookieExpiry)
            ? cookieExpiry
            : Date.now() + this.maxAgeMs;
    }
}

module.exports = {
    openDatabase,
    SqliteSessionStore
};
