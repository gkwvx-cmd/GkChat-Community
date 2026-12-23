const {
    createOAuthState,
    createPkcePair,
    validateOAuthState
} = require("../utils/crypto");
const { AppError } = require("../utils/errors");

function saveSession(request) {
    return new Promise((resolve, reject) => {
        request.session.save((error) => {
            if (error) {
                reject(error);
                return;
            }

            resolve();
        });
    });
}

function regenerateSession(request) {
    return new Promise((resolve, reject) => {
        request.session.regenerate((error) => {
            if (error) {
                reject(error);
                return;
            }

            resolve();
        });
    });
}

function destroySession(request) {
    return new Promise((resolve, reject) => {
        request.session.destroy((error) => {
            if (error) {
                reject(error);
                return;
            }

            resolve();
        });
    });
}

function createAuthController({ config, googleAuthService, tokenService }) {
    return {
        async start(request, response) {
            const state = createOAuthState();
            const { verifier, challenge } = createPkcePair();
            request.session.oauthAttempt = {
                state,
                verifier,
                expiresAt: Date.now() + 10 * 60 * 1000
            };

            const authorizationUrl = googleAuthService.createAuthorizationUrl(
                state,
                challenge
            );
            await saveSession(request);

            response.set("Cache-Control", "no-store");
            response.set("Referrer-Policy", "no-referrer");
            response.redirect(302, authorizationUrl);
        },

        async callback(request, response) {
            const attempt = request.session.oauthAttempt;
            const returnedState = request.query.state;
            if (
                !attempt ||
                !validateOAuthState(attempt.state, returnedState)
            ) {
                throw new AppError(400, "OAUTH_STATE_INVALID", "OAuth state validation failed.");
            }

            if (
                !Number.isFinite(attempt.expiresAt) ||
                attempt.expiresAt <= Date.now()
            ) {
                delete request.session.oauthAttempt;
                await saveSession(request);
                throw new AppError(400, "OAUTH_STATE_EXPIRED", "OAuth state has expired.");
            }

            delete request.session.oauthAttempt;
            await saveSession(request);

            if (request.query.error) {
                response.set("Cache-Control", "no-store");
                response.redirect(303, "/?auth_error=access_denied");
                return;
            }

            const code = request.query.code;
            if (typeof code !== "string" || code.length === 0 || code.length > 4096) {
                throw new AppError(400, "OAUTH_CODE_INVALID", "OAuth authorization code is invalid.");
            }

            let tokens;
            try {
                tokens = await googleAuthService.exchangeCode(
                    code,
                    attempt.verifier
                );
            } catch (error) {
                if (error.code !== "GOOGLE_OAUTH_EXCHANGE_FAILED") {
                    throw error;
                }

                response.set("Cache-Control", "no-store");
                response.redirect(303, "/?auth_error=connection_failed");
                return;
            }
            const grantedScopes =
                typeof tokens.scope === "string" ? tokens.scope.split(/\s+/) : [];

            if (
                typeof tokens.access_token !== "string" ||
                grantedScopes.length !== config.googleScopes.length ||
                !grantedScopes.includes(config.googleScopes[0])
            ) {
                response.set("Cache-Control", "no-store");
                response.redirect(303, "/?auth_error=scope_missing");
                return;
            }

            await regenerateSession(request);
            request.session.auth = {
                authenticated: true,
                provider: "google"
            };
            await saveSession(request);

            try {
                tokenService.save(request.sessionID, tokens);
            } catch (error) {
                await destroySession(request);
                throw error;
            }

            response.set("Cache-Control", "no-store");
            response.set("Referrer-Policy", "no-referrer");
            response.redirect(303, "/");
        },

        status(request, response) {
            const sessionAuth = request.session?.auth;
            if (!sessionAuth?.authenticated || sessionAuth.provider !== "google") {
                response.set("Cache-Control", "no-store");
                response.json({ authenticated: false, available: true });
                return;
            }

            const tokens = tokenService.get(request.sessionID);
            if (!tokens) {
                response.set("Cache-Control", "no-store");
                response.json({ authenticated: false, available: true });
                return;
            }

            response.set("Cache-Control", "no-store");
            response.json({
                authenticated: true,
                available: true,
                provider: "google",
                expiresAt: Number.isFinite(tokens.expiry_date)
                    ? new Date(tokens.expiry_date).toISOString()
                    : null
            });
        },

        async logout(request, response) {
            tokenService.delete(request.sessionID);
            await destroySession(request);
            response.clearCookie("gkchat.sid", {
                domain: config.sessionCookieDomain,
                httpOnly: true,
                path: "/",
                sameSite: "lax",
                secure: config.nodeEnv === "production"
            });
            response.set("Cache-Control", "no-store");
            response.json({ authenticated: false });
        }
    };
}

module.exports = createAuthController;
