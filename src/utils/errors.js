const logger = require("../logger");

class AppError extends Error {
    constructor(status, code, message) {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.code = code;
    }
}

function mapGoogleApiError(error) {
    const reason =
        error?.response?.data?.error?.errors?.[0]?.reason ||
        error?.errors?.[0]?.reason;
    const status = error?.response?.status || error?.code;
    const logReason =
        typeof reason === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(reason)
            ? reason
            : undefined;

    logger.error("google_api_failed", {
        errorName: error?.name,
        status: Number.isInteger(status) ? status : undefined,
        errorCode:
            typeof error?.code === "string" &&
            /^[A-Za-z0-9_.-]{1,80}$/.test(error.code)
                ? error.code
                : undefined,
        reason: logReason
    });

    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
        return new AppError(429, "YOUTUBE_QUOTA_EXCEEDED", "YouTube API quota exceeded.");
    }

    if (reason === "liveChatEnded") {
        return new AppError(410, "LIVE_CHAT_ENDED", "The live chat has ended.");
    }

    if (reason === "liveChatNotFound") {
        return new AppError(404, "LIVE_CHAT_NOT_FOUND", "Live chat was not found.");
    }

    if (status === 401 || reason === "authError") {
        return new AppError(401, "GOOGLE_AUTH_REQUIRED", "Google authorization is required.");
    }

    if (status === 403 || reason === "forbidden") {
        return new AppError(403, "GOOGLE_FORBIDDEN", "Google denied this request.");
    }

    return new AppError(502, "GOOGLE_API_ERROR", "The Google API request failed.");
}

module.exports = {
    AppError,
    mapGoogleApiError
};
