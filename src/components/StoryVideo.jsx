import React, { useCallback, useEffect, useState } from 'react';
import { Linking, View, useWindowDimensions } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { VideoView, useVideoPlayer } from 'expo-video';
import { BText, Button, Field, Sheet, Surface, radius, space, useTheme } from '../beui';
import { STORY_VIDEOS } from '../data/stories';
import { getStoryVideo, setStoryVideo } from '../db/queries';
import { parseVideoSource } from '../utils/video';

function FilePlayer({ url }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      nativeControls
      allowsFullscreen
      style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: '#000' }}
    />
  );
}

export default function StoryVideo({ story }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [override, setOverride] = useState(undefined); // undefined = still loading
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setOverride(undefined);
    getStoryVideo(story.id).then((v) => alive && setOverride(v));
    return () => {
      alive = false;
    };
  }, [story.id]);

  const source = override || STORY_VIDEOS[story.id] || null;
  const parsed = parseVideoSource(source);
  const playerWidth = width - space.lg * 2;

  const findOnYouTube = useCallback(() => {
    const q = encodeURIComponent(`${story.title} Bible story`);
    Linking.openURL(`https://www.youtube.com/results?search_query=${q}`);
  }, [story.title]);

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
      setError('Paste a YouTube link, a YouTube ID, or a direct .mp4 link.');
      return;
    }
    await setStoryVideo(story.id, draft.trim());
    setOverride(draft.trim());
    setEditing(false);
  };

  return (
    <View>
      {parsed ? (
        <View style={{ borderRadius: radius.md, overflow: 'hidden' }}>
          {parsed.type === 'youtube' ? (
            <YoutubePlayer height={Math.round((playerWidth * 9) / 16)} width={playerWidth} videoId={parsed.id} />
          ) : (
            <FilePlayer url={parsed.url} />
          )}
        </View>
      ) : (
        <Surface style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <BText variant="heading">No video for this story yet</BText>
          <BText variant="caption" soft style={{ textAlign: 'center' }}>
            Find one on YouTube, then paste its link here to watch it inside the app.
          </BText>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button small variant="soft" icon="logo-youtube" label="Find a video" onPress={findOnYouTube} />
            <Button small icon="link" label="Add link" onPress={openEditor} />
          </View>
        </Surface>
      )}

      {parsed ? (
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button small variant="ghost" icon="swap-horizontal" label="Change video" onPress={openEditor} />
          <Button small variant="ghost" icon="logo-youtube" label="Find another" onPress={findOnYouTube} />
        </View>
      ) : null}

      <Sheet visible={editing} onClose={() => setEditing(false)} title="Story video">
        <Field
          placeholder="https://www.youtube.com/watch?v=..."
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
          Leave it empty and save to remove the video.
        </BText>
        <Button label="Save video" onPress={saveDraft} style={{ marginTop: space.lg }} />
      </Sheet>
    </View>
  );
}
