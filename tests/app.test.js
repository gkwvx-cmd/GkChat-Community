const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const createApp = require("../src/app");
const { loadConfig } = require("../src/config/env");

const app = createApp(loadConfig({ NODE_ENV: "test" }));
let server;
let baseUrl;

before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
    }

    app.locals.close();
});

test("GET /health preserves the health response", async () => {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        application: "GkChat Community",
        version: "1.0.0",
        status: "online"
    });
});

test("GET / serves the existing web interface", async () => {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    assert.match(html, /GkChat Community/);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-powered-by"), null);
    assert.doesNotMatch(
        response.headers.get("content-security-policy"),
        /upgrade-insecure-requests/
    );
});

test("unknown routes return a JSON 404", async () => {
    const response = await fetch(`${baseUrl}/missing`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Not Found" });
});

test("malformed JSON is handled by the global error handler", async () => {
    const response = await fetch(`${baseUrl}/health`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{invalid"
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Bad Request" });
});

test("OAuth status is safe when configuration is absent", async () => {
    const response = await fetch(`${baseUrl}/api/auth/status`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        authenticated: false,
        available: false
    });
});

test("YouTube routes reject unauthenticated requests", async () => {
    const response = await fetch(`${baseUrl}/api/youtube/streams`);

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "Unauthorized" });
});
