const { STATUS_CODES } = require("node:http");
const logger = require("../logger");

module.exports = function errorHandler(error, req, res, next) {
    if (res.headersSent) {
        next(error);
        return;
    }

    const status =
        Number.isInteger(error.status) && error.status >= 400 && error.status <= 599
            ? error.status
            : 500;

    logger.error("request_failed", {
        method: req.method,
        path: req.originalUrl.split("?", 1)[0],
        status,
        errorName: error.name,
        errorCode: error.code
    });

    res.status(status).json({
        error: status >= 500 ? "Internal Server Error" : STATUS_CODES[status] || "Request Failed"
    });
};
