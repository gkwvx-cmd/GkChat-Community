const { google } = require("googleapis");
const { mapGoogleApiError } = require("../utils/errors");

const MESSAGE_CACHE_LIMIT = 5000;
const CHAT_CACHE_LIMIT = 32;

class LiveChatService {
    constructor(youtubeApi = google.youtube({ version: "v3" })) {
        this.youtubeApi = youtubeApi;
        this.seenMessages = new Map();
    }

    async listMessages({ auth, liveChatId, pageToken }) {
        try {
            const response = await this.youtubeApi.liveChatMessages.list({
                auth,
                liveChatId,
                part: ["id", "snippet", "authorDetails"],
                maxResults: 200,
                pageToken
            });
            const data = response.data;
            const messages = [];

            for (const item of data.items || []) {
                if (!item.id || this.hasSeen(liveChatId, item.id)) {
                    continue;
                }

                messages.push({
                    id: item.id,
                    publishedAt: item.snippet?.publishedAt,
                    messageType: item.snippet?.type,
                    text:
                        item.snippet?.textMessageDetails?.messageText ||
                        item.snippet?.superChatDetails?.userComment ||
                        "",
                    author: {
                        id: item.authorDetails?.channelId,
                        displayName: item.authorDetails?.displayName,
                        profileImageUrl: item.authorDetails?.profileImageUrl,
                        isModerator: item.authorDetails?.isChatModerator,
                        isOwner: item.authorDetails?.isChatOwner,
                        isSponsor: item.authorDetails?.isChatSponsor,
                        isVerified: item.authorDetails?.isVerified
                    },
                    superChat: item.snippet?.superChatDetails
                        ? {
                              amountDisplayString:
                                  item.snippet.superChatDetails.amountDisplayString,
                              amountMicros:
                                  item.snippet.superChatDetails.amountMicros,
                              currency: item.snippet.superChatDetails.currency
                          }
                        : undefined
                });
            }

            return {
                messages,
                nextPageToken: data.nextPageToken || null,
                pollingIntervalMillis: Number.isFinite(data.pollingIntervalMillis)
                    ? data.pollingIntervalMillis
                    : null
            };
        } catch (error) {
            throw mapGoogleApiError(error);
        }
    }

    hasSeen(liveChatId, messageId) {
        let messages = this.seenMessages.get(liveChatId);
        if (!messages) {
            if (this.seenMessages.size >= CHAT_CACHE_LIMIT) {
                this.seenMessages.delete(this.seenMessages.keys().next().value);
            }

            messages = new Map();
            this.seenMessages.set(liveChatId, messages);
        }

        if (messages.has(messageId)) {
            return true;
        }

        messages.set(messageId, true);
        if (messages.size > MESSAGE_CACHE_LIMIT) {
            messages.delete(messages.keys().next().value);
        }

        return false;
    }
}

module.exports = LiveChatService;
