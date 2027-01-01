import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import YoutubePlayer from "react-native-youtube-iframe";
import { VideoView, useVideoPlayer } from "expo-video";
import Ionicons from "../beui/Icon";
import { BText, Field, Sheet, Surface, radius, space, useTheme } from "../beui";
import { Button } from "./vui";
import { getStoryVideoThumbnail, STORY_VIDEOS } from "../data/stories";
import { getStoryHeroImage } from "../data/heroImages";
import { getStoryVideo, setStoryVideo } from "../db/queries";
import { useSettings } from "../store/settings";
import { parseBibleProjectVideoUrl, parseVideoSource } from "../utils/video";
import StoryCover from "./StoryCover";

function VideoPoster({ story, thumbnail, allowOnlineContent = true, loading = true, error = "" }) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        { zIndex: 2, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#0B152B" },
      ]}
    >
      <StoryCover
        story={story}
        aspectRatio={16 / 9}
        showTitle={false}
        thumbnail={thumbnail}
        allowOnlineContent={allowOnlineContent}
        fallbackSource={getStoryHeroImage(story.id)}
        style={StyleSheet.absoluteFillObject}
      />
      <View
        style={{
          alignItems: "center",
          gap: space.xs,
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
          borderRadius: radius.md,
          backgroundColor: "rgba(7,16,36,0.68)",
          maxWidth: "85%",
        }}
      >
        {loading ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="play-circle" size={34} color="#FFFFFF" />}
        <BText variant="caption" color="#FFFFFF" style={{ textAlign: "center" }}>
          {error ? `Could not load video: ${error}` : loading ? "Loading video…" : "Tap play to begin"}
        </BText>
      </View>
    </View>
  );
}

function FilePlayer({ url, story, thumbnail, allowOnlineContent }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    const statusSubscription = player.addListener("statusChange", (event) => {
      if (event.status === "error") {
        setError(event.error?.message || "Unable to play this video.");
      }
    });
    const playingSubscription = player.addListener("playingChange", (event) => {
      if (event.isPlaying) setReady(true);
    });
    player.play();
    return () => {
      statusSubscription.remove();
      playingSubscription.remove();
    };
  }, [player]);

  return (
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" }}>
      <VideoView
        player={player}
        nativeControls
        allowsFullscreen
        contentFit="contain"
        surfaceType={Platform.OS === "android" ? "textureView" : undefined}
        onFirstFrameRender={() => setReady(true)}
        style={{ width: "100%", height: "100%" }}
      />
      {!ready ? (
        <VideoPoster
          story={story}
          thumbnail={thumbnail}
          allowOnlineContent={allowOnlineContent}
          loading={!error}
          error={error}
        />
      ) : null}
    </View>
  );
}

function BibleProjectPlayer({ url, story, thumbnail, allowOnlineContent }) {
  const [videoUrl, setVideoUrl] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setVideoUrl(null);
    setError("");
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.text();
      })
      .then((html) => {
        const source = parseBibleProjectVideoUrl(html);
        if (!source) throw new Error("No playable video source found");
        if (alive) setVideoUrl(source);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : "Unable to load video");
      });
    return () => {
      alive = false;
    };
  }, [url]);

  if (error || !videoUrl) {
    return (
      <View style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radius.md, overflow: "hidden", backgroundColor: "#000" }}>
        <VideoPoster
          story={story}
          thumbnail={thumbnail}
          allowOnlineContent={allowOnlineContent}
          loading={!error}
          error={error}
        />
      </View>
    );
  }

  return (
    <FilePlayer
      url={videoUrl}
      story={story}
      thumbnail={thumbnail}
      allowOnlineContent={allowOnlineContent}
    />
  );
}

export default function StoryVideo({ story, navigation }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const allowOnlineContent = useSettings((s) => s.allowOnlineContent);

  const [override, setOverride] = useState(undefined);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [youtubeReady, setYoutubeReady] = useState(false);
  const [youtubeStarted, setYoutubeStarted] = useState(false);

  useEffect(() => {
    let alive = true;
    setOverride(undefined);
    getStoryVideo(story.id).then((v) => alive && setOverride(v));
    return () => {
      alive = false;
    };
  }, [story.id]);

  const source = override || STORY_VIDEOS[story.id] || null;
  const parsedSource = parseVideoSource(source);
  const isRemote =
    (typeof source === "string" && /^https?:\/\//i.test(source)) ||
    parsedSource?.type === "youtube" ||
    parsedSource?.type === "bibleproject";
  const blockedByPrivacy = isRemote && !allowOnlineContent;
  const parsed = blockedByPrivacy ? null : parsedSource;
  const playerWidth = Math.max(240, width - space.lg * 2);
  const thumbnail = getStoryVideoThumbnail(story.id);

  useEffect(() => {
    setYoutubeReady(false);
    setYoutubeStarted(false);
  }, [story.id, parsed?.type, parsed?.id]);

  const findOnBibleProject = useCallback(() => {
    Linking.openURL("https://bibleproject.com/videos/");
  }, []);

  const openEditor = () => {
    setDraft(override || "");
    setError("");
    setEditing(true);
  };

  const saveDraft = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      await setStoryVideo(story.id, null);
      setOverride(null);
      setEditing(false);
      return;
    }
    if (!parseVideoSource(trimmed)) {
      setError("Paste a BibleProject URL, YouTube link/ID, or direct .mp4 URL.");
      return;
    }
    await setStoryVideo(story.id, trimmed);
    setOverride(trimmed);
    setEditing(false);
  };

  return (
    <View style={{ gap: space.sm }}>
      {blockedByPrivacy ? (
        <Surface style={{ alignItems: "center", gap: space.sm, padding: space.lg }}>
          <BText variant="heading">Online video is off</BText>
          <BText variant="caption" soft style={{ textAlign: "center" }}>
            Enable online content in Settings to stream story videos.
          </BText>
          <Button small variant="soft" label="Open Settings" onPress={() => navigation.navigate("Settings")} />
        </Surface>
      ) : parsed ? (
        <View style={{ backgroundColor: "#000" }}>
          {parsed.type === "youtube" ? (
            <View style={{ width: playerWidth, height: Math.round((playerWidth * 9) / 16) }}>
              <YoutubePlayer
                height={Math.round((playerWidth * 9) / 16)}
                width={playerWidth}
                videoId={parsed.id}
                onReady={() => setYoutubeReady(true)}
                onChangeState={(state) => {
                  if (state === "playing" || state === "paused") setYoutubeStarted(true);
                }}
              />
              {!youtubeStarted ? (
                <VideoPoster
                  story={story}
                  thumbnail={thumbnail}
                  allowOnlineContent={allowOnlineContent}
                  loading={!youtubeReady}
                />
              ) : null}
            </View>
          ) : parsed.type === "bibleproject" ? (
            <BibleProjectPlayer
              url={parsed.url}
              story={story}
              thumbnail={thumbnail}
              allowOnlineContent={allowOnlineContent}
            />
          ) : (
            <FilePlayer
              url={parsed.url}
              story={story}
              thumbnail={thumbnail}
              allowOnlineContent={allowOnlineContent}
            />
          )}
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <View style={{ borderRadius: radius.lg, overflow: "hidden" }}>
            <StoryCover
              story={story}
              aspectRatio={16 / 9}
              showTitle={false}
              thumbnail={thumbnail}
              allowOnlineContent={allowOnlineContent}
              fallbackSource={getStoryHeroImage(story.id)}
            />
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: space.md,
                bottom: space.md,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: radius.pill,
                backgroundColor: "rgba(7,16,36,0.68)",
              }}
            >
              <BText variant="caption" color="#FFFFFF">
                No video linked yet
              </BText>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              small
              variant="soft"
              icon={allowOnlineContent ? "play" : "settings-outline"}
              label={allowOnlineContent ? "Browse videos" : "Settings"}
              onPress={allowOnlineContent ? findOnBibleProject : () => navigation.navigate("Settings")}
              style={{ flex: 1 }}
            />
            <Button small icon="link" label="Add link" onPress={openEditor} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {parsed ? (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button small variant="ghost" icon="swap-horizontal" label="Change video" onPress={openEditor} />
          <Button small variant="ghost" icon="play" label="Find another" onPress={findOnBibleProject} />
        </View>
      ) : null}

      <Sheet visible={editing} onClose={() => setEditing(false)} title="Story video">
        <Field
          placeholder="https://bibleproject.com/videos/.../"
          value={draft}
          onChangeText={(v) => {
            setDraft(v);
            setError("");
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        {error ? <BText variant="caption" color={t.danger} style={{ marginTop: space.xs }}>{error}</BText> : null}
        <BText variant="caption" soft style={{ marginTop: space.sm }}>
          Supports BibleProject URLs, YouTube links/IDs, or direct .mp4 files. Leave blank to clear.
        </BText>
        <Button label="Save video" onPress={saveDraft} style={{ marginTop: space.lg }} />
      </Sheet>
    </View>
  );
}