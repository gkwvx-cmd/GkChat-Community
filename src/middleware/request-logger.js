const logger = require("../logger");

module.exports = function requestLogger(req, res, next) {
    const startedAt = process.hrtime.bigint();
    const requestPath = req.path;

    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

        logger.info("http_request", {
            method: req.method,
            path: requestPath,
            status: res.statusCode,
            durationMs: Math.round(durationMs * 100) / 100
        });
    });

    next();
};
