const { createCipheriv, createDecipheriv, randomBytes } = require("node:crypto");

const TOKEN_FIELDS = [
    "access_token",
    "refresh_token",
    "token_type",
    "scope",
    "expiry_date"
];

class TokenService {
    constructor(database, encryptionKey) {
        this.database = database;
        this.encryptionKey = Buffer.from(encryptionKey);
        this.saveStatement = database.prepare(
            `INSERT INTO encrypted_tokens (session_id, iv, ciphertext, auth_tag, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(session_id) DO UPDATE SET
                iv = excluded.iv,
                ciphertext = excluded.ciphertext,
                auth_tag = excluded.auth_tag,
                updated_at = excluded.updated_at`
        );
        this.getStatement = database.prepare(
            "SELECT iv, ciphertext, auth_tag FROM encrypted_tokens WHERE session_id = ?"
        );
    }

    save(sessionId, tokens) {
        const safeTokens = Object.fromEntries(
            TOKEN_FIELDS.filter((field) => tokens[field] !== undefined).map((field) => [
                field,
                tokens[field]
            ])
        );
        const iv = randomBytes(12);
        const cipher = createCipheriv("aes-256-gcm", this.encryptionKey, iv);
        cipher.setAAD(Buffer.from(sessionId));
        const ciphertext = Buffer.concat([
            cipher.update(JSON.stringify(safeTokens), "utf8"),
            cipher.final()
        ]);

        this.saveStatement.run(
            sessionId,
            iv.toString("base64"),
            ciphertext.toString("base64"),
            cipher.getAuthTag().toString("base64"),
            Date.now()
        );
    }

    get(sessionId) {
        const record = this.getStatement.get(sessionId);
        if (!record) {
            return undefined;
        }

        try {
            const decipher = createDecipheriv(
                "aes-256-gcm",
                this.encryptionKey,
                Buffer.from(record.iv, "base64")
            );
            decipher.setAAD(Buffer.from(sessionId));
            decipher.setAuthTag(Buffer.from(record.auth_tag, "base64"));
            const plaintext = Buffer.concat([
                decipher.update(Buffer.from(record.ciphertext, "base64")),
                decipher.final()
            ]).toString("utf8");

            return JSON.parse(plaintext);
        } catch {
            throw new Error("Stored credentials could not be decrypted.");
        }
    }

    delete(sessionId) {
        this.database
            .prepare("DELETE FROM encrypted_tokens WHERE session_id = ?")
            .run(sessionId);
    }
}

module.exports = TokenService;
