const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const createApp = require("../src/app");
const { loadConfig, YOUTUBE_READ_ONLY_SCOPE } = require("../src/config/env");
const {
    createOAuthState,
    createPkcePair,
    validateOAuthState
} = require("../src/utils/crypto");
const GoogleAuthService = require("../src/services/google-auth.service");
const { AppError } = require("../src/utils/errors");

const temporaryDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), "gkchat-auth-test-")
);
const config = loadConfig({
    NODE_ENV: "test",
    APP_URL: "http://127.0.0.1",
    GOOGLE_CLIENT_ID: "test-client-id",
    GOOGLE_CLIENT_SECRET: "test-client-secret",
    GOOGLE_REDIRECT_URI:
        "http://127.0.0.1/api/auth/google/callback",
    GOOGLE_SCOPES: YOUTUBE_READ_ONLY_SCOPE,
    SESSION_SECRET: "test-session-secret-which-is-long-enough",
    TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString("base64"),
    SESSION_DB_PATH: path.join(temporaryDirectory, "auth.sqlite")
});

const googleAuthService = {
    createAuthorizationUrl(state, challenge) {
        const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        url.searchParams.set("state", state);
        url.searchParams.set("code_challenge", challenge);
        url.searchParams.set("code_challenge_method", "S256");
        return url.toString();
    },
    async exchangeCode(code, verifier) {
        assert.equal(code, "test-authorization-code");
        assert.equal(typeof verifier, "string");
        return {
            access_token: "test-access-token-never-in-session",
            refresh_token: "test-refresh-token-never-in-session",
            token_type: "Bearer",
            scope: YOUTUBE_READ_ONLY_SCOPE,
            expiry_date: Date.now() + 60_000
        };
    },
    async getAuthorizedClient(sessionId, tokenService) {
        if (!tokenService.get(sessionId)) {
            throw new AppError(401, "GOOGLE_AUTH_REQUIRED", "Not authorized.");
        }

        return { authenticated: true };
    }
};

const app = createApp(config, {
    googleAuthService,
    youtubeService: {
        async getChannel() {
            return { id: "channel-1", title: "Test channel" };
        },
        async listActiveStreams() {
            return { items: [], nextPageToken: null };
        },
        async getStream() {
            return { id: "stream-1", liveChatId: "chat-1" };
        }
    },
    liveChatService: {
        async listMessages() {
            return {
                messages: [],
                nextPageToken: null,
                pollingIntervalMillis: 5000
            };
        }
    }
});

let server;
let baseUrl;

function sessionCookie(response) {
    const cookie = response.headers.get("set-cookie");
    assert.ok(cookie, "response should set a session cookie");
    return cookie.split(";", 1)[0];
}

async function startAuthorization() {
    const response = await fetch(`${baseUrl}/api/auth/google`, {
        redirect: "manual"
    });

    assert.equal(response.status, 302);
    const location = new URL(response.headers.get("location"));

    return {
        cookie: sessionCookie(response),
        state: location.searchParams.get("state"),
        challenge: location.searchParams.get("code_challenge")
    };
}

before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
    }

    app.locals.close();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("OAuth state and PKCE values are cryptographically bound", () => {
    const firstState = createOAuthState();
    const secondState = createOAuthState();
    const pair = createPkcePair();

    assert.notEqual(firstState, secondState);
    assert.equal(validateOAuthState(firstState, firstState), true);
    assert.equal(validateOAuthState(firstState, secondState), false);
    assert.equal(pair.verifier.length, 43);
    assert.equal(pair.challenge.length, 43);
    assert.equal(
        pair.challenge,
        createHash("sha256").update(pair.verifier).digest("base64url")
    );
});

test("Google auth client receives the S256 challenge and verifier", async () => {
    let authorizationOptions;
    let tokenOptions;
    const fakeClient = {
        generateAuthUrl(options) {
            authorizationOptions = options;
            return "https://accounts.google.com/test";
        },
        async getToken(options) {
            tokenOptions = options;
            return { tokens: { access_token: "test-token" } };
        }
    };
    const service = new GoogleAuthService(config, () => fakeClient);
    const verifier = "v".repeat(43);
    const challenge = "c".repeat(43);

    service.createAuthorizationUrl("test-state", challenge);
    await service.exchangeCode("test-code", verifier);

    assert.equal(authorizationOptions.code_challenge, challenge);
    assert.equal(authorizationOptions.code_challenge_method, "S256");
    assert.deepEqual(tokenOptions, {
        code: "test-code",
        codeVerifier: verifier,
        redirect_uri: config.googleRedirectUri
    });
});

test("Google token refresh persists the new access token and old refresh token", async () => {
    let tokensListener;
    const fakeClient = {
        credentials: undefined,
        setCredentials(credentials) {
            this.credentials = credentials;
        },
        on(eventName, listener) {
            assert.equal(eventName, "tokens");
            tokensListener = listener;
        },
        async getAccessToken() {
            const freshTokens = {
                access_token: "refreshed-access-token",
                expiry_date: Date.now() + 60_000
            };
            tokensListener(freshTokens);
            this.credentials = { ...this.credentials, ...freshTokens };
        }
    };
    const savedTokens = [];
    const tokenService = {
        get() {
            return {
                access_token: "expired-access-token",
                refresh_token: "persisted-refresh-token",
                expiry_date: Date.now() - 1000
            };
        },
        save(sessionId, tokens) {
            savedTokens.push({ sessionId, tokens });
        },
        delete() {}
    };
    const service = new GoogleAuthService(config, () => fakeClient);

    await service.getAuthorizedClient("session-id", tokenService);

    assert.equal(savedTokens.at(-1).tokens.access_token, "refreshed-access-token");
    assert.equal(savedTokens.at(-1).tokens.refresh_token, "persisted-refresh-token");
});

test("authorization callback rejects an invalid state", async () => {
    const attempt = await startAuthorization();
    const response = await fetch(
        `${baseUrl}/api/auth/google/callback?code=test-authorization-code&state=wrong`,
        {
            headers: { cookie: attempt.cookie },
            redirect: "manual"
        }
    );

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Bad Request" });
});

test("Google consent denial returns a safe UI error without authenticating", async () => {
    const attempt = await startAuthorization();
    const response = await fetch(
        `${baseUrl}/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(attempt.state)}`,
        {
            headers: { cookie: attempt.cookie },
            redirect: "manual"
        }
    );

    assert.equal(response.status, 303);
    assert.equal(new URL(response.headers.get("location"), baseUrl).searchParams.get("auth_error"), "access_denied");
});

test("OAuth callback stores encrypted tokens and never returns them", async () => {
    const attempt = await startAuthorization();
    assert.ok(attempt.state);
    assert.ok(attempt.challenge);

    const callback = await fetch(
        `${baseUrl}/api/auth/google/callback?code=test-authorization-code&state=${encodeURIComponent(attempt.state)}`,
        {
            headers: { cookie: attempt.cookie },
            redirect: "manual"
        }
    );

    assert.equal(callback.status, 303);
    const authenticatedCookie = sessionCookie(callback);
    const status = await fetch(`${baseUrl}/api/auth/status`, {
        headers: { cookie: authenticatedCookie }
    });
    const statusBody = await status.json();

    assert.equal(statusBody.authenticated, true);
    assert.equal(statusBody.provider, "google");
    assert.ok(statusBody.expiresAt);
    assert.equal("access_token" in statusBody, false);
    assert.equal("refresh_token" in statusBody, false);

    const storedCiphertext = app.locals.database
        .prepare("SELECT ciphertext FROM encrypted_tokens")
        .get().ciphertext;
    assert.equal(storedCiphertext.includes("test-access-token"), false);

    const protectedResponse = await fetch(`${baseUrl}/api/youtube/streams`, {
        headers: { cookie: authenticatedCookie }
    });
    assert.equal(protectedResponse.status, 200);
    assert.deepEqual(await protectedResponse.json(), {
        items: [],
        nextPageToken: null
    });

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
            cookie: authenticatedCookie,
            origin: config.appUrl
        }
    });
    assert.equal(logout.status, 200);
    assert.deepEqual(await logout.json(), { authenticated: false });

    const afterLogout = await fetch(`${baseUrl}/api/auth/status`, {
        headers: { cookie: authenticatedCookie }
    });
    assert.equal((await afterLogout.json()).authenticated, false);
});

test("logout rejects requests from a different origin", async () => {
    const attempt = await startAuthorization();
    const response = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
            cookie: attempt.cookie,
            origin: "https://attacker.invalid"
        }
    });

    assert.equal(response.status, 403);
});
