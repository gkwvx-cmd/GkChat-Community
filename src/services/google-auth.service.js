const { google } = require("googleapis");
const logger = require("../logger");
const { AppError } = require("../utils/errors");

class GoogleAuthService {
    constructor(config, oauthClientFactory) {
        this.config = config;
        this.oauthClientFactory =
            oauthClientFactory ||
            (() =>
                new google.auth.OAuth2(
                    config.googleClientId,
                    config.googleClientSecret,
                    config.googleRedirectUri
                ));
    }

    createClient(credentials) {
        const client = this.oauthClientFactory();
        if (credentials) {
            client.setCredentials(credentials);
        }

        return client;
    }

    createAuthorizationUrl(state, codeChallenge) {
        return this.createClient().generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            redirect_uri: this.config.googleRedirectUri,
            scope: this.config.googleScopes,
            state,
            code_challenge: codeChallenge,
            code_challenge_method: "S256"
        });
    }

    async exchangeCode(code, codeVerifier) {
        try {
            const { tokens } = await this.createClient().getToken({
                code,
                codeVerifier,
                redirect_uri: this.config.googleRedirectUri
            });

            return tokens;
        } catch (error) {
            const providerCode =
                typeof error?.response?.data?.error === "string"
                    ? error.response.data.error
                    : error?.code;
            logger.error("google_oauth_exchange_failed", {
                errorName: error?.name,
                status: Number.isInteger(error?.response?.status)
                    ? error.response.status
                    : undefined,
                errorCode:
                    typeof providerCode === "string" &&
                    /^[A-Za-z0-9_.-]{1,80}$/.test(providerCode)
                        ? providerCode
                        : undefined
            });
            throw new AppError(
                502,
                "GOOGLE_OAUTH_EXCHANGE_FAILED",
                "Google authorization code exchange failed."
            );
        }
    }

    async getAuthorizedClient(sessionId, tokenService) {
        const tokens = tokenService.get(sessionId);
        if (!tokens) {
            throw new AppError(401, "GOOGLE_AUTH_REQUIRED", "Google authorization is required.");
        }

        if (
            Number.isFinite(tokens.expiry_date) &&
            tokens.expiry_date <= Date.now() &&
            !tokens.refresh_token
        ) {
            tokenService.delete(sessionId);
            throw new AppError(
                401,
                "GOOGLE_AUTH_EXPIRED",
                "Google authorization has expired and must be renewed."
            );
        }

        const client = this.createClient(tokens);
        client.on("tokens", (newTokens) => {
            tokenService.save(sessionId, {
                ...client.credentials,
                ...newTokens
            });
        });

        try {
            await client.getAccessToken();
            tokenService.save(sessionId, client.credentials);
        } catch (error) {
            if (error?.response?.data?.error === "invalid_grant") {
                tokenService.delete(sessionId);
                throw new AppError(
                    401,
                    "GOOGLE_AUTH_REVOKED",
                    "Google authorization has expired or been revoked."
                );
            }

            logger.error("google_token_refresh_failed", {
                errorName: error?.name,
                status: Number.isInteger(error?.response?.status)
                    ? error.response.status
                    : undefined,
                errorCode:
                    typeof error?.code === "string" &&
                    /^[A-Za-z0-9_.-]{1,80}$/.test(error.code)
                        ? error.code
                        : undefined
            });
            throw new AppError(502, "GOOGLE_TOKEN_REFRESH_FAILED", "Google token refresh failed.");
        }

        return client;
    }
}

module.exports = GoogleAuthService;
