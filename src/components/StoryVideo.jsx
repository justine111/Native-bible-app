import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "../beui/Icon";
import YoutubePlayer from "react-native-youtube-iframe";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  BText,
  Field,
  Sheet,
  Surface,
  radius,
  space,
  useTheme,
} from "../beui";
import { Button } from "./vui";
import { getStoryVideoThumbnail, STORY_VIDEOS } from "../data/stories";
import { getStoryVideo, setStoryVideo } from "../db/queries";
import { useSettings } from "../store/settings";
import { parseVideoSource } from "../utils/video";
import StoryCover from "./StoryCover";
import { getStoryHeroImage } from "../data/heroImages";

function VideoPoster({ story, thumbnail, loading = true }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#111827",
      }}
    >
      <StoryCover
        story={story}
        aspectRatio={16 / 9}
        showTitle={false}
        thumbnail={thumbnail}
        fallbackSource={getStoryHeroImage(story.id)}
      />
      <View
        style={{
          alignItems: "center",
          gap: space.xs,
          padding: space.sm,
          borderRadius: radius.md,
          backgroundColor: "rgba(0,0,0,0.52)",
        }}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Ionicons name="play-circle" size={36} color="#FFFFFF" />
        )}
        <BText variant="caption" color="#FFFFFF">
          {loading ? "Loading video" : "Tap play to begin"}
        </BText>
      </View>
    </View>
  );
}

function FilePlayer({ url, story, thumbnail }) {
  const [ready, setReady] = useState(false);
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    player.play();
  }, [player]);

  return (
    <View
      style={{
        width: "100%",
        aspectRatio: 16 / 9,
        borderRadius: radius.md,
        backgroundColor: "#000",
        overflow: "hidden",
      }}
    >
      <VideoView
        player={player}
        nativeControls
        allowsFullscreen
        onFirstFrameRender={() => setReady(true)}
        style={{ width: "100%", height: "100%" }}
      />
      {!ready ? <VideoPoster story={story} thumbnail={thumbnail} /> : null}
    </View>
  );
}

function BibleProjectPlayer({ url, story, thumbnail }) {
  const [videoUrl, setVideoUrl] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setVideoUrl(null);
    setError("");

    const loadVideo = async () => {
      try {
        const response = await fetch(url);
        if (!response.ok)
          throw new Error(`BibleProject returned ${response.status}`);
        const html = await response.text();
        const match = html.match(/"contentUrl"\s*:\s*"([^"]+\.mp4[^"]*)"/);
        if (!match)
          throw new Error("BibleProject did not provide a video file");
        if (alive) setVideoUrl(match[1]);
      } catch (e) {
        if (alive)
          setError(
            e instanceof Error
              ? e.message
              : "Unable to load the BibleProject video",
          );
      }
    };

    loadVideo();
    return () => {
      alive = false;
    };
  }, [url]);

  if (error) {
    return (
      <View
        style={{
          aspectRatio: 16 / 9,
          backgroundColor: "#000",
          overflow: "hidden",
        }}
      >
        <VideoPoster story={story} thumbnail={thumbnail} />
        <BText
          variant="caption"
          color="#fff"
          style={{
            position: "absolute",
            left: space.md,
            right: space.md,
            bottom: space.md,
            textAlign: "center",
            padding: space.sm,
            backgroundColor: "rgba(0,0,0,0.7)",
          }}
        >
          Could not load video: {error}
        </BText>
      </View>
    );
  }

  if (!videoUrl) {
    return (
      <View style={{ aspectRatio: 16 / 9, overflow: "hidden" }}>
        <VideoPoster story={story} thumbnail={thumbnail} />
      </View>
    );
  }

  return <FilePlayer url={videoUrl} story={story} thumbnail={thumbnail} />;
}

export default function StoryVideo({ story, navigation }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [override, setOverride] = useState(undefined); // undefined = still loading
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const allowOnlineContent = useSettings((state) => state.allowOnlineContent);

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
  const playerWidth = width - space.lg * 2;
  const thumbnail = allowOnlineContent
    ? getStoryVideoThumbnail(story.id)
    : null;
  const [youtubeReady, setYoutubeReady] = useState(false);
  const [youtubeStarted, setYoutubeStarted] = useState(false);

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
    if (!draft.trim()) {
      await setStoryVideo(story.id, null);
      setOverride(null);
      setEditing(false);
      return;
    }
    if (!parseVideoSource(draft)) {
      setError(
        "Paste a BibleProject video URL, YouTube link/ID, or direct .mp4 link.",
      );
      return;
    }
    await setStoryVideo(story.id, draft.trim());
    setOverride(draft.trim());
    setEditing(false);
  };

  return (
    <View>
      {blockedByPrivacy ? (
        <Surface
          style={{
            alignItems: "center",
            gap: space.md,
            paddingVertical: space.xl,
          }}
        >
          <BText variant="heading">Online video is off</BText>
          <BText variant="caption" soft style={{ textAlign: "center" }}>
            Turn on online content in Settings to load third-party story videos.
          </BText>
          <Button
            small
            variant="soft"
            label="Open Settings"
            onPress={() => navigation.navigate("Settings")}
          />
        </Surface>
      ) : parsed ? (
        <View style={{ borderRadius: radius.md, overflow: "hidden" }}>
          {parsed.type === "youtube" ? (
            <View
              style={{
                width: playerWidth,
                height: Math.round((playerWidth * 9) / 16),
              }}
            >
              <YoutubePlayer
                height={Math.round((playerWidth * 9) / 16)}
                width={playerWidth}
                videoId={parsed.id}
                onReady={() => setYoutubeReady(true)}
                onChangeState={(state) => {
                  if (state === "playing" || state === "paused")
                    setYoutubeStarted(true);
                }}
              />
              {!youtubeStarted ? (
                <VideoPoster
                  story={story}
                  thumbnail={thumbnail}
                  loading={!youtubeReady}
                />
              ) : null}
            </View>
          ) : parsed.type === "bibleproject" ? (
            <BibleProjectPlayer
              url={parsed.url}
              story={story}
              thumbnail={thumbnail}
            />
          ) : (
            <FilePlayer url={parsed.url} story={story} thumbnail={thumbnail} />
          )}
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <View style={{ borderRadius: radius.lg, overflow: "hidden" }}>
            <StoryCover
              story={story}
              aspectRatio={16 / 9}
              showTitle={false}
              thumbnail={thumbnail}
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
                backgroundColor: "rgba(0,0,0,0.55)",
              }}
            >
              <BText variant="caption" color="#FFFFFF">
                No video for this story yet
              </BText>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {allowOnlineContent ? (
              <Button small variant="soft" icon="play" label="Find a video" onPress={findOnBibleProject} style={{ flex: 1 }} />
            ) : (
              <Button
                small
                variant="soft"
                label="Open Settings"
                onPress={() => navigation.navigate("Settings")}
                style={{ flex: 1 }}
              />
            )}
            <Button small icon="link" label="Add link" onPress={openEditor} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {parsed ? (
        <View
          style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}
        >
          <Button
            small
            variant="ghost"
            icon="swap-horizontal"
            label="Change video"
            onPress={openEditor}
          />
          <Button
            small
            variant="ghost"
            icon="play"
            label="Find another"
            onPress={findOnBibleProject}
          />
        </View>
      ) : null}

      <Sheet
        visible={editing}
        onClose={() => setEditing(false)}
        title="Story video"
      >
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
        {error ? (
          <BText
            variant="caption"
            color={t.danger}
            style={{ marginTop: space.sm }}
          >
            {error}
          </BText>
        ) : null}
        <BText variant="caption" soft style={{ marginTop: space.sm }}>
          BibleProject iframe code, YouTube links, and direct video links are
          supported. Leave it empty and save to remove the video.
        </BText>
        <Button
          label="Save video"
          onPress={saveDraft}
          style={{ marginTop: space.lg }}
        />
      </Sheet>
    </View>
  );
}
