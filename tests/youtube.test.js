const assert = require("node:assert/strict");
const { test } = require("node:test");
const LiveChatService = require("../src/services/live-chat.service");
const YoutubeService = require("../src/services/youtube.service");
const { AppError } = require("../src/utils/errors");

test("active stream lookup returns an empty list without inventing streams", async () => {
    const service = new YoutubeService({
        liveBroadcasts: {
            async list(options) {
                assert.equal(options.pageToken, "previous-page");
                return {
                    data: {
                        items: [],
                        nextPageToken: "next-stream-page"
                    }
                };
            }
        }
    });

    assert.deepEqual(await service.listActiveStreams({}, "previous-page"), {
        items: [],
        nextPageToken: "next-stream-page"
    });
});

test("live chat preserves the polling interval and removes duplicate messages", async () => {
    const message = {
        id: "message-1",
        snippet: {
            type: "textMessageEvent",
            textMessageDetails: { messageText: "hello" }
        },
        authorDetails: { displayName: "Viewer" }
    };
    const service = new LiveChatService({
        liveChatMessages: {
            async list() {
                return {
                    data: {
                        items: [message, message],
                        nextPageToken: "next-page",
                        pollingIntervalMillis: 4321
                    }
                };
            }
        }
    });

    const firstPage = await service.listMessages({
        auth: {},
        liveChatId: "chat-1"
    });
    const repeatedPage = await service.listMessages({
        auth: {},
        liveChatId: "chat-1"
    });

    assert.equal(firstPage.messages.length, 1);
    assert.equal(firstPage.messages[0].text, "hello");
    assert.equal(firstPage.nextPageToken, "next-page");
    assert.equal(firstPage.pollingIntervalMillis, 4321);
    assert.equal(repeatedPage.messages.length, 0);
});

test("YouTube quota errors are translated to rate-limit responses", async () => {
    const service = new YoutubeService({
        liveBroadcasts: {
            async list() {
                const error = new Error("quota");
                error.response = {
                    status: 403,
                    data: {
                        error: {
                            errors: [{ reason: "quotaExceeded" }]
                        }
                    }
                };
                throw error;
            }
        }
    });

    await assert.rejects(
        service.listActiveStreams({}),
        (error) =>
            error instanceof AppError &&
            error.status === 429 &&
            error.code === "YOUTUBE_QUOTA_EXCEEDED"
    );
});

test("ended live chats return a specific terminal status", async () => {
    const service = new LiveChatService({
        liveChatMessages: {
            async list() {
                const error = new Error("ended");
                error.response = {
                    status: 403,
                    data: {
                        error: {
                            errors: [{ reason: "liveChatEnded" }]
                        }
                    }
                };
                throw error;
            }
        }
    });

    await assert.rejects(
        service.listMessages({ auth: {}, liveChatId: "chat-1" }),
        (error) => error.status === 410 && error.code === "LIVE_CHAT_ENDED"
    );
});
