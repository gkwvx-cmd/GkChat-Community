const express = require("express");
const { rateLimit } = require("express-rate-limit");
const createAuthController = require("../controllers/auth.controller");
const { AppError } = require("../utils/errors");
const sameOrigin = require("../middleware/same-origin");

function createAuthRouter(dependencies) {
    const router = express.Router();
    const controller = createAuthController(dependencies);
    const originCheck = sameOrigin(dependencies.config);
    const startLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: true,
        legacyHeaders: false
    });
    const callbackLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        standardHeaders: true,
        legacyHeaders: false
    });

    router.get("/google", startLimiter, controller.start);
    router.get("/google/callback", callbackLimiter, controller.callback);
    router.get("/status", controller.status);
    router.post("/logout", originCheck, controller.logout);

    return router;
}

function createUnavailableAuthRouter() {
    const router = express.Router();
    const unavailable = (request, response, next) => {
        next(new AppError(503, "OAUTH_NOT_CONFIGURED", "Google OAuth is not configured."));
    };

    router.get("/status", (request, response) => {
        response.set("Cache-Control", "no-store");
        response.json({ authenticated: false, available: false });
    });
    router.get("/google", unavailable);
    router.get("/google/callback", unavailable);
    router.post("/logout", unavailable);

    return router;
}

module.exports = {
    createAuthRouter,
    createUnavailableAuthRouter
};
