const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { loadConfig, YOUTUBE_READ_ONLY_SCOPE } = require("../src/config/env");

function createEnvironment(overrides = {}) {
    return {
        NODE_ENV: "test",
        APP_URL: "http://localhost:3000",
        GOOGLE_CLIENT_ID: "test-client-id",
        GOOGLE_CLIENT_SECRET: "test-client-secret",
        GOOGLE_REDIRECT_URI:
            "http://localhost:3000/api/auth/google/callback",
        GOOGLE_SCOPES: YOUTUBE_READ_ONLY_SCOPE,
        SESSION_SECRET: "s".repeat(40),
        TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
        ...overrides
    };
}

test("configuration loads minimal mode without OAuth credentials", () => {
    const config = loadConfig({ NODE_ENV: "test" });

    assert.equal(config.port, 3000);
    assert.equal(config.oauthEnabled, false);
    assert.equal(config.version, require("../package.json").version);
});

test("configuration enables OAuth only with valid server-side secrets", () => {
    const config = loadConfig(createEnvironment());

    assert.equal(config.oauthEnabled, true);
    assert.equal(config.googleScopes.length, 1);
    assert.equal(config.tokenEncryptionKey.length, 32);
});

test("configuration rejects invalid port, redirect URI and encryption key", () => {
    assert.throws(() => loadConfig({ NODE_ENV: "test", PORT: "70000" }), /PORT/);
    assert.throws(
        () => loadConfig({ NODE_ENV: "test", TRUST_PROXY: "sometimes" }),
        /TRUST_PROXY/
    );
    assert.throws(
        () =>
            loadConfig(
                createEnvironment({
                    GOOGLE_REDIRECT_URI: "https://wrong.example/callback"
                })
            ),
        /GOOGLE_REDIRECT_URI/
    );
    assert.throws(
        () =>
            loadConfig(
                createEnvironment({
                    TOKEN_ENCRYPTION_KEY: "not-a-32-byte-key"
                })
            ),
        /TOKEN_ENCRYPTION_KEY/
    );
    assert.throws(
        () =>
            loadConfig(
                createEnvironment({
                    SESSION_DB_PATH: path.join(__dirname, "..", "public", "tokens.sqlite")
                })
            ),
        /public directory/
    );
    const sharedKey = Buffer.alloc(32, 3).toString("base64");
    assert.throws(
        () =>
            loadConfig(
                createEnvironment({
                    SESSION_SECRET: sharedKey,
                    TOKEN_ENCRYPTION_KEY: sharedKey
                })
            ),
        /must be different/
    );
});

test("production requires complete OAuth configuration and HTTPS", () => {
    assert.throws(
        () => loadConfig({ NODE_ENV: "production" }),
        /Production requires OAuth settings/
    );
    assert.throws(
        () =>
            loadConfig(
                createEnvironment({
                    NODE_ENV: "production"
                })
            ),
        /APP_URL/
    );
});
