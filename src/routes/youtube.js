const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { AppError } = require("../utils/errors");

const RESOURCE_ID = /^[A-Za-z0-9_-]{1,128}$/;

function createYoutubeRouter({ youtubeService, requireAuth }) {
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

    router.get("/channel", async (request, response) => {
        response.json(await youtubeService.getChannel(request.googleAuth));
    });

    router.get("/streams", async (request, response, next) => {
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
            await youtubeService.listActiveStreams(
                request.googleAuth,
                pageToken
            )
        );
    });

    router.get("/streams/:streamId", async (request, response, next) => {
        if (!RESOURCE_ID.test(request.params.streamId)) {
            next(new AppError(400, "STREAM_ID_INVALID", "Stream ID is invalid."));
            return;
        }

        response.json(
            await youtubeService.getStream(
                request.googleAuth,
                request.params.streamId
            )
        );
    });

    return router;
}

module.exports = createYoutubeRouter;
