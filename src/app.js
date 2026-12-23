const express = require("express");
const path = require("node:path");
const helmet = require("helmet");
const session = require("express-session");
const { openDatabase, SqliteSessionStore } = require("./services/database.service");
const TokenService = require("./services/token.service");
const GoogleAuthService = require("./services/google-auth.service");
const YoutubeService = require("./services/youtube.service");
const LiveChatService = require("./services/live-chat.service");
const createRequireAuth = require("./middleware/require-auth");
const errorHandler = require("./middleware/error-handler");
const notFound = require("./middleware/not-found");
const requestLogger = require("./middleware/request-logger");
const createHealthRouter = require("./routes/health");
const createChatRouter = require("./routes/chat");
const createYoutubeRouter = require("./routes/youtube");
const { createAuthRouter, createUnavailableAuthRouter } = require("./routes/auth");

function createApp(config, dependencies = {}) {
    const app = express();
    const database = config.oauthEnabled
        ? dependencies.database || openDatabase(config.databasePath)
        : undefined;
    const tokenService = config.oauthEnabled
        ? dependencies.tokenService ||
          new TokenService(database, config.tokenEncryptionKey)
        : undefined;
    const googleAuthService = config.oauthEnabled
        ? dependencies.googleAuthService || new GoogleAuthService(config)
        : undefined;
    const youtubeService =
        dependencies.youtubeService || new YoutubeService();
    const liveChatService =
        dependencies.liveChatService || new LiveChatService();

    app.disable("x-powered-by");
    if (config.trustProxy) {
        app.set("trust proxy", 1);
    }

    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    "upgrade-insecure-requests":
                        config.nodeEnv === "production" ? [] : null
                }
            },
            strictTransportSecurity:
                config.nodeEnv === "production" ? undefined : false
        })
    );
    app.use(requestLogger);
    app.use(express.json({ limit: "16kb" }));
    app.use(express.static(path.join(__dirname, "..", "public")));
    app.use("/health", createHealthRouter(config));
    app.use("/api", (request, response, next) => {
        response.set("Cache-Control", "no-store");
        response.vary("Origin");
        next();
    });

    let requireAuth;
    if (config.oauthEnabled) {
        const sessionStore =
            dependencies.sessionStore ||
            new SqliteSessionStore(database, config.sessionMaxAgeMs);
        app.use(
            "/api",
            session({
                name: "gkchat.sid",
                secret: config.sessionSecret,
                store: sessionStore,
                resave: false,
                saveUninitialized: false,
                rolling: false,
                proxy: config.trustProxy,
                cookie: {
                    domain: config.sessionCookieDomain,
                    httpOnly: true,
                    maxAge: config.sessionMaxAgeMs,
                    path: "/",
                    sameSite: "lax",
                    secure: config.nodeEnv === "production"
                }
            })
        );
        requireAuth = createRequireAuth({
            config,
            googleAuthService,
            tokenService
        });
        app.use(
            "/api/auth",
            createAuthRouter({
                config,
                googleAuthService,
                tokenService
            })
        );
    } else {
        requireAuth = (request, response) => {
            response.status(401).json({ error: "Unauthorized" });
        };
        app.use("/api/auth", createUnavailableAuthRouter());
    }

    app.use(
        "/api/youtube",
        createYoutubeRouter({ youtubeService, requireAuth })
    );
    app.use(
        "/api/chat",
        createChatRouter({ liveChatService, requireAuth })
    );
    app.use(notFound);
    app.use(errorHandler);

    app.locals.close = () => database?.close();
    app.locals.database = database;
    app.locals.tokenService = tokenService;

    return app;
}

module.exports = createApp;
