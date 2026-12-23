const express = require("express");

function createHealthRouter(config) {
    const router = express.Router();

    router.get("/", (request, response) => {
        response.json({
            application: config.application,
            version: config.healthVersion,
            status: "online"
        });
    });

    return router;
}

module.exports = createHealthRouter;
