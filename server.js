require("dotenv").config();

const { loadConfig } = require("./src/config/env");
const createApp = require("./src/app");
const logger = require("./src/logger");

const config = loadConfig();
const app = createApp(config);
const server = app.listen(config.port, config.host, () => {
    logger.info("server_started", {
        application: config.application,
        version: config.version,
        host: config.host,
        port: config.port
    });
});

server.on("error", (error) => {
    logger.error("server_start_failed", {
        errorName: error.name,
        errorCode: error.code,
        host: config.host,
        port: config.port
    });
    process.exitCode = 1;
});
