const path = require("node:path");
const packageInfo = require("../../package.json");

const YOUTUBE_READ_ONLY_SCOPE =
    "https://www.googleapis.com/auth/youtube.readonly";
const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";

function parsePort(value) {
    if (value === undefined || value === "") {
        return 3000;
    }

    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be an integer between 1 and 65535.");
    }

    return port;
}

function parseBaseUrl(value, nodeEnv) {
    if (!value) {
        return undefined;
    }

    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error("APP_URL must be a valid absolute URL.");
    }

    const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== "/" ||
        url.search ||
        url.hash ||
        (nodeEnv === "production" && url.protocol !== "https:") ||
        (url.protocol === "http:" && !localHost)
    ) {
        throw new Error("APP_URL must be an HTTPS origin (HTTP is allowed only for localhost).");
    }

    return url.origin;
}

function parseRedirectUri(value, appUrl) {
    if (!value) {
        return undefined;
    }

    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error("GOOGLE_REDIRECT_URI must be an absolute URL.");
    }

    if (
        !appUrl ||
        url.origin !== appUrl ||
        url.pathname !== GOOGLE_CALLBACK_PATH ||
        url.search ||
        url.hash ||
        url.username ||
        url.password
    ) {
        throw new Error(
            `GOOGLE_REDIRECT_URI must use APP_URL and the ${GOOGLE_CALLBACK_PATH} route.`
        );
    }

    return url.toString();
}

function parseEncryptionKey(value) {
    if (!value) {
        return undefined;
    }

    const key = Buffer.from(value, "base64");
    if (key.length !== 32 || key.toString("base64") !== value) {
        throw new Error("TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
    }

    return key;
}

function parseCookieDomain(value) {
    if (!value) {
        return undefined;
    }

    const domain = value.trim();
    if (!/^(?:\.?[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)$/i.test(domain)) {
        throw new Error("SESSION_COOKIE_DOMAIN must be a hostname.");
    }

    return domain;
}

function parseSessionMaxAge(value) {
    if (value === undefined || value === "") {
        return 8 * 60 * 60 * 1000;
    }

    const maxAge = Number(value);
    if (!Number.isInteger(maxAge) || maxAge < 5 * 60 * 1000 || maxAge > 30 * 24 * 60 * 60 * 1000) {
        throw new Error("SESSION_MAX_AGE_MS must be between 300000 and 2592000000.");
    }

    return maxAge;
}

function parseHost(value) {
    const host = value?.trim() || "0.0.0.0";
    if (/[\s/?#]/.test(host)) {
        throw new Error("HOST must be a hostname or IP address.");
    }

    return host;
}

function parseTrustProxy(value) {
    if (value === undefined || value === "" || value === "false") {
        return false;
    }

    if (value === "true") {
        return true;
    }

    throw new Error("TRUST_PROXY must be true or false.");
}

function isWithinDirectory(directory, filename) {
    const relative = path.relative(directory, filename);
    return (
        relative === "" ||
        (relative !== ".." &&
            !relative.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(relative))
    );
}

function loadConfig(env = process.env) {
    const nodeEnv = env.NODE_ENV || "development";
    if (!["development", "test", "production"].includes(nodeEnv)) {
        throw new Error("NODE_ENV must be development, test, or production.");
    }

    const appUrl = parseBaseUrl(env.APP_URL, nodeEnv);
    const redirectUri = parseRedirectUri(env.GOOGLE_REDIRECT_URI, appUrl);
    const configuredScopes = (env.GOOGLE_SCOPES || YOUTUBE_READ_ONLY_SCOPE)
        .split(/\s+/)
        .filter(Boolean);
    if (
        configuredScopes.length !== 1 ||
        configuredScopes[0] !== YOUTUBE_READ_ONLY_SCOPE
    ) {
        throw new Error("GOOGLE_SCOPES must contain only the YouTube read-only scope.");
    }

    const sessionSecret = env.SESSION_SECRET || undefined;
    if (sessionSecret && Buffer.byteLength(sessionSecret) < 32) {
        throw new Error("SESSION_SECRET must contain at least 32 bytes.");
    }

    const encryptionKey = parseEncryptionKey(env.TOKEN_ENCRYPTION_KEY);
    if (sessionSecret && sessionSecret === env.TOKEN_ENCRYPTION_KEY) {
        throw new Error("SESSION_SECRET and TOKEN_ENCRYPTION_KEY must be different.");
    }
    const googleClientId = env.GOOGLE_CLIENT_ID || undefined;
    const googleClientSecret = env.GOOGLE_CLIENT_SECRET || undefined;
    const databasePath = path.resolve(
        env.SESSION_DB_PATH || path.join(process.cwd(), "data", "gkchat.sqlite")
    );
    const publicDirectory = path.resolve(__dirname, "../../public");
    if (isWithinDirectory(publicDirectory, databasePath)) {
        throw new Error("SESSION_DB_PATH must not be inside the public directory.");
    }
    const missingOAuthSettings = [
        ["APP_URL", appUrl],
        ["GOOGLE_CLIENT_ID", googleClientId],
        ["GOOGLE_CLIENT_SECRET", googleClientSecret],
        ["GOOGLE_REDIRECT_URI", redirectUri],
        ["SESSION_SECRET", sessionSecret],
        ["TOKEN_ENCRYPTION_KEY", encryptionKey]
    ]
        .filter(([, value]) => !value)
        .map(([name]) => name);

    if (nodeEnv === "production" && missingOAuthSettings.length > 0) {
        throw new Error(
            `Production requires OAuth settings: ${missingOAuthSettings.join(", ")}.`
        );
    }

    return Object.freeze({
        application: "GkChat Community",
        version: packageInfo.version,
        healthVersion: "1.0.0",
        nodeEnv,
        host: parseHost(env.HOST),
        port: parsePort(env.PORT),
        appUrl,
        googleRedirectUri: redirectUri,
        googleClientId,
        googleClientSecret,
        googleScopes: Object.freeze(configuredScopes),
        sessionSecret,
        tokenEncryptionKey: encryptionKey,
        sessionCookieDomain: parseCookieDomain(env.SESSION_COOKIE_DOMAIN),
        sessionMaxAgeMs: parseSessionMaxAge(env.SESSION_MAX_AGE_MS),
        databasePath,
        trustProxy: parseTrustProxy(env.TRUST_PROXY),
        oauthEnabled: missingOAuthSettings.length === 0
    });
}

module.exports = {
    GOOGLE_CALLBACK_PATH,
    YOUTUBE_READ_ONLY_SCOPE,
    loadConfig
};
