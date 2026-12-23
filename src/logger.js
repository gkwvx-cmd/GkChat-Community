const SENSITIVE_FIELD =
    /token|secret|authorization|cookie|code.?verifier|oauth.?state/i;

function redact(value, fieldName = "") {
    if (SENSITIVE_FIELD.test(fieldName)) {
        return "[REDACTED]";
    }

    if (Array.isArray(value)) {
        return value.map((item) => redact(item));
    }

    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [key, redact(entry, key)])
        );
    }

    return value;
}

function write(level, message, fields = {}) {
    const entry = {
        ...redact(fields),
        timestamp: new Date().toISOString(),
        level,
        message
    };

    const output = JSON.stringify(entry);

    if (level === "error") {
        console.error(output);
        return;
    }

    console.log(output);
}

module.exports = Object.freeze({
    info(message, fields) {
        write("info", message, fields);
    },
    error(message, fields) {
        write("error", message, fields);
    }
});
