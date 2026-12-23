const { google } = require("googleapis");
const { AppError, mapGoogleApiError } = require("../utils/errors");

class YoutubeService {
    constructor(youtubeApi = google.youtube({ version: "v3" })) {
        this.youtubeApi = youtubeApi;
    }

    async getChannel(auth) {
        try {
            const response = await this.youtubeApi.channels.list({
                auth,
                part: ["id", "snippet"],
                mine: true
            });
            const channel = response.data.items?.[0];

            if (!channel) {
                throw new AppError(404, "CHANNEL_NOT_FOUND", "Authenticated channel was not found.");
            }

            return {
                id: channel.id,
                title: channel.snippet?.title,
                customUrl: channel.snippet?.customUrl,
                thumbnailUrl: channel.snippet?.thumbnails?.default?.url
            };
        } catch (error) {
            if (error instanceof AppError) {
                throw error;
            }

            throw mapGoogleApiError(error);
        }
    }

    async listActiveStreams(auth, pageToken) {
        try {
            const response = await this.youtubeApi.liveBroadcasts.list({
                auth,
                part: ["id", "snippet", "status", "contentDetails"],
                broadcastStatus: "active",
                maxResults: 50,
                pageToken
            });

            return {
                items: (response.data.items || []).map((broadcast) => ({
                    id: broadcast.id,
                    title: broadcast.snippet?.title,
                    description: broadcast.snippet?.description,
                    scheduledStartTime: broadcast.snippet?.scheduledStartTime,
                    actualStartTime: broadcast.snippet?.actualStartTime,
                    lifeCycleStatus: broadcast.status?.lifeCycleStatus,
                    liveChatId: broadcast.snippet?.liveChatId
                })),
                nextPageToken: response.data.nextPageToken || null
            };
        } catch (error) {
            throw mapGoogleApiError(error);
        }
    }

    async getStream(auth, streamId) {
        try {
            const response = await this.youtubeApi.liveBroadcasts.list({
                auth,
                id: streamId,
                part: ["id", "snippet", "status", "contentDetails"],
                maxResults: 1
            });
            const broadcast = response.data.items?.[0];

            if (!broadcast) {
                throw new AppError(404, "STREAM_NOT_FOUND", "Live stream was not found.");
            }

            return {
                id: broadcast.id,
                title: broadcast.snippet?.title,
                description: broadcast.snippet?.description,
                scheduledStartTime: broadcast.snippet?.scheduledStartTime,
                actualStartTime: broadcast.snippet?.actualStartTime,
                lifeCycleStatus: broadcast.status?.lifeCycleStatus,
                liveChatId: broadcast.snippet?.liveChatId
            };
        } catch (error) {
            if (error instanceof AppError) {
                throw error;
            }

            throw mapGoogleApiError(error);
        }
    }
}

module.exports = YoutubeService;
