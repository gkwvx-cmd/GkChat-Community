const { AppError } = require("../utils/errors");

module.exports = function sameOrigin(config) {
    return function verifyOrigin(request, response, next) {
        if (request.get("origin") !== config.appUrl) {
            next(new AppError(403, "CROSS_ORIGIN_REQUEST", "Cross-origin request rejected."));
            return;
        }

        next();
    };
};
