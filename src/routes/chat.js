const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { AppError } = require("../utils/errors");

const LIVE_CHAT_ID = /^[A-Za-z0-9_-]{1,128}$/;

function createChatRouter({ liveChatService, requireAuth }) {
    const router = express.Router();

    router.use(
        rateLimit({
            windowMs: 60 * 1000,
            limit: 30,
            standardHeaders: true,
            legacyHeaders: false
        })
    );
    router.use(requireAuth);
    router.get("/:liveChatId/messages", async (request, response, next) => {
        if (!LIVE_CHAT_ID.test(request.params.liveChatId)) {
            next(new AppError(400, "LIVE_CHAT_ID_INVALID", "Live chat ID is invalid."));
            return;
        }

        const pageToken = request.query.pageToken;
        if (
            pageToken !== undefined &&
            (typeof pageToken !== "string" ||
                pageToken.length > 1024 ||
                /[\u0000-\u001f]/.test(pageToken))
        ) {
            next(new AppError(400, "PAGE_TOKEN_INVALID", "Page token is invalid."));
            return;
        }

        response.json(
            await liveChatService.listMessages({
                auth: request.googleAuth,
                liveChatId: request.params.liveChatId,
                pageToken
            })
        );
    });

    return router;
}

module.exports = createChatRouter;
