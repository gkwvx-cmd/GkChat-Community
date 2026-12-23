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

function createRequireAuth({ config, googleAuthService, tokenService }) {
    return async function requireAuth(request, response, next) {
        if (!request.session?.auth?.authenticated) {
            response.status(401).json({ error: "Unauthorized" });
            return;
        }

        try {
            const client = await googleAuthService.getAuthorizedClient(
                request.sessionID,
                tokenService
            );
            request.googleAuth = client;
            next();
        } catch (error) {
            if (error.status === 401) {
                tokenService.delete(request.sessionID);
                await destroySession(request);
                response.clearCookie("gkchat.sid", {
                    domain: config.sessionCookieDomain,
                    httpOnly: true,
                    path: "/",
                    sameSite: "lax",
                    secure: config.nodeEnv === "production"
                });
                response.status(401).json({ error: "Unauthorized" });
                return;
            }

            next(error);
        }
    };
}

module.exports = createRequireAuth;
