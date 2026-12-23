const { createHash, randomBytes, timingSafeEqual } = require("node:crypto");

function createOAuthState() {
    return randomBytes(32).toString("base64url");
}

function createPkcePair() {
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256")
        .update(verifier)
        .digest("base64url");

    return { verifier, challenge };
}

function validateOAuthState(expected, actual) {
    if (
        typeof expected !== "string" ||
        typeof actual !== "string" ||
        expected.length > 128 ||
        actual.length > 128
    ) {
        return false;
    }

    const expectedBytes = Buffer.from(expected);
    const actualBytes = Buffer.from(actual);

    return (
        expectedBytes.length === actualBytes.length &&
        timingSafeEqual(expectedBytes, actualBytes)
    );
}

module.exports = {
    createOAuthState,
    createPkcePair,
    validateOAuthState
};
