import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, View, useWindowDimensions } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { VideoView, useVideoPlayer } from 'expo-video';
import { BText, Button, Field, Sheet, Surface, radius, space, useTheme } from '../beui';
import { STORY_VIDEOS } from '../data/stories';
import { getStoryVideo, setStoryVideo } from '../db/queries';
import { useSettings } from '../store/settings';
import { parseVideoSource } from '../utils/video';

function FilePlayer({ url }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    player.play();
  }, [player]);

  return (
    <VideoView
      player={player}
      nativeControls
      allowsFullscreen
      style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: '#000' }}
    />
  );
}

function BibleProjectPlayer({ url }) {
  const [videoUrl, setVideoUrl] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;

    const loadVideo = async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`BibleProject returned ${response.status}`);
        const html = await response.text();
        const match = html.match(/"contentUrl"\s*:\s*"([^"]+\.mp4[^"]*)"/);
        if (!match) throw new Error('BibleProject did not provide a video file');
        if (alive) setVideoUrl(match[1]);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Unable to load the BibleProject video');
      }
    };

    loadVideo();
    return () => {
      alive = false;
    };
  }, [url]);

  if (error) {
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', aspectRatio: 16 / 9, backgroundColor: '#000' }}>
        <BText variant="caption" color="#fff" style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
          {error}
        </BText>
      </View>
    );
  }

  if (!videoUrl) {
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', aspectRatio: 16 / 9, backgroundColor: '#000' }}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  return <FilePlayer url={videoUrl} />;
}

export default function StoryVideo({ story, navigation }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [override, setOverride] = useState(undefined); // undefined = still loading
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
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
    (typeof source === 'string' && /^https?:\/\//i.test(source)) ||
    parsedSource?.type === 'youtube' ||
    parsedSource?.type === 'bibleproject';
  const blockedByPrivacy = isRemote && !allowOnlineContent;
  const parsed = blockedByPrivacy ? null : parsedSource;
  const playerWidth = width - space.lg * 2;

  const findOnBibleProject = useCallback(() => {
    Linking.openURL('https://bibleproject.com/videos/');
  }, []);

  const openEditor = () => {
    setDraft(override || '');
    setError('');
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
      setError('Paste a BibleProject video URL, YouTube link/ID, or direct .mp4 link.');
      return;
    }
    await setStoryVideo(story.id, draft.trim());
    setOverride(draft.trim());
    setEditing(false);
  };

  return (
    <View>
      {blockedByPrivacy ? (
        <Surface style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <BText variant="heading">Online video is off</BText>
          <BText variant="caption" soft style={{ textAlign: 'center' }}>
            Turn on online content in Settings to load third-party story videos.
          </BText>
          <Button
            small
            variant="soft"
            label="Open Settings"
            onPress={() => navigation.navigate('Tabs', { screen: 'Settings' })}
          />
        </Surface>
      ) : parsed ? (
        <View style={{ borderRadius: radius.md, overflow: 'hidden' }}>
          {parsed.type === 'youtube' ? (
            <YoutubePlayer height={Math.round((playerWidth * 9) / 16)} width={playerWidth} videoId={parsed.id} />
          ) : parsed.type === 'bibleproject' ? (
            <BibleProjectPlayer url={parsed.url} />
          ) : (
            <FilePlayer url={parsed.url} />
          )}
        </View>
      ) : (
        <Surface style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <BText variant="heading">No video for this story yet</BText>
          <BText variant="caption" soft style={{ textAlign: 'center' }}>
            Find one on BibleProject, then paste its link or iframe code here to watch it inside the app.
          </BText>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {allowOnlineContent ? (
              <Button small variant="soft" icon="play" label="Find a video" onPress={findOnBibleProject} />
            ) : (
              <Button
                small
                variant="soft"
                label="Open Settings"
                onPress={() => navigation.navigate('Tabs', { screen: 'Settings' })}
              />
            )}
            <Button small icon="link" label="Add link" onPress={openEditor} />
          </View>
        </Surface>
      )}

      {parsed ? (
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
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
            setError('');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        {error ? (
          <BText variant="caption" color={t.danger} style={{ marginTop: space.sm }}>
            {error}
          </BText>
        ) : null}
        <BText variant="caption" soft style={{ marginTop: space.sm }}>
          BibleProject iframe code, YouTube links, and direct video links are supported.
          Leave it empty and save to remove the video.
        </BText>
        <Button label="Save video" onPress={saveDraft} style={{ marginTop: space.lg }} />
      </Sheet>
    </View>
  );
}
