// spotify.js — Cleaned structure (wire up your working search/download APIs)

const axios = require("axios");
const { Module } = require("../main");
const config = require("../config");

const isFromMe = Boolean(config.FROM_ME);
const pendingSpotify = new Map(); // sender -> { key, results, expiresAt }

function getSpotifyTrackId(input = "") {
  const match = String(input).match(/track\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

async function downloadTrackBySpotifyId(_message, _trackId, _statusKey) {
  // TODO: Replace with your working Spotify downloader API + audio send logic.
  throw new Error("downloadTrackBySpotifyId is not implemented.");
}

async function searchSpotifyTracks(_query) {
  // TODO: Replace with your working search endpoint (old/new APIs in your snippet are not defined).
  return [];
}

Module(
  {
    pattern: "spotify ?(.*)",
    fromMe: isFromMe,
    desc: "Search & Download Spotify songs.",
    type: "downloader",
  },
  async (message, match) => {
    const query = (match[1] || message.reply_message?.text || "").trim();
    if (!query) {
      return await message.sendReply("_Give me a song name or Spotify URL!_");
    }

    const waitMsg = await message.sendReply(`_Searching for:_ *${query}*`);
    const directId = query.startsWith("http") ? getSpotifyTrackId(query) : null;

    if (directId) {
      try {
        const trackInfo = await downloadTrackBySpotifyId(message, directId, waitMsg?.key);
        return await message.edit(
          `✅ Success: *${trackInfo.title}* - ${trackInfo.artist}`,
          message.jid,
          waitMsg.key,
        );
      } catch (err) {
        console.error("Direct Download Error:", err);
        return await message.edit("_Error downloading track!_", message.jid, waitMsg.key);
      }
    }

    try {
      const results = (await searchSpotifyTracks(query)).slice(0, 8);
      if (!results.length) {
        return await message.edit("_No tracks found!_", message.jid, waitMsg.key);
      }

      const list = results
        .map(
          (t, i) =>
            `*${i + 1}. ${t.title || t.trackName}*\n_by ${t.artists || t.artist}_`,
        )
        .join("\n\n");

      await message.edit(
        `🎵 *Search results for:* _"${query}"_\n\n${list}\n\n_Reply with a number (1–${results.length}) to download_`,
        message.jid,
        waitMsg.key,
      );

      pendingSpotify.set(message.sender, {
        key: waitMsg.key,
        results,
        expiresAt: Date.now() + 2 * 60 * 1000,
      });
    } catch (err) {
      console.error("Search Error:", err);
      return await message.edit("_Error fetching search results!_", message.jid, waitMsg.key);
    }
  },
);

Module(
  {
    on: "text",
    fromMe: false,
  },
  async (message) => {
    const state = pendingSpotify.get(message.sender);
    if (!state) return;

    if (Date.now() > state.expiresAt) {
      pendingSpotify.delete(message.sender);
      return;
    }

    const rawText = (message.text || message.message || "").trim();
    const selected = Number.parseInt(rawText, 10);
    if (!Number.isInteger(selected) || selected < 1 || selected > state.results.length) {
      return;
    }

    const track = state.results[selected - 1];
    pendingSpotify.delete(message.sender);

    const trackId = track.id || getSpotifyTrackId(track.spotifyUrl || track.url || "");
    if (!trackId) {
      return await message.edit("_Error: Could not find track ID!_", message.jid, state.key);
    }

    try {
      const trackInfo = await downloadTrackBySpotifyId(message, trackId, state.key);
      await message.edit(
        `✅ Success: *${trackInfo.title}* - ${trackInfo.artist}`,
        message.jid,
        state.key,
      );
    } catch (err) {
      console.error("Selected Download Error:", err);
      await message.edit("_Error downloading the selected track!_", message.jid, state.key);
    }
  },
);
