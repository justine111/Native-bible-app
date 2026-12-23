import React from 'react';
import { View } from 'react-native';
import { BText, IconButton, ProgressBar, space, useTheme } from '../beui';

export default function NarrationBar({
  status,
  index,
  total,
  title,
  onToggle,
  onPrev,
  onNext,
  onStop,
  onSetTimer,
  remainingSeconds,
}) {
  const t = useTheme();
  const reading = index != null && index >= 0;
  const progress = reading && total ? (index + 1) / total : 0;
  return (
    <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line }}>
      <ProgressBar value={progress} style={{ borderRadius: 0 }} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          gap: space.xs,
        }}
      >
        <View style={{ flex: 1 }}>
          <BText variant="label" numberOfLines={1}>
            {title}
          </BText>
          <BText variant="caption" soft>
            {status === 'paused' ? 'Paused' : 'Listening'}
            {reading ? ` \u2022 verse ${index + 1} of ${total}` : ''}
            {remainingSeconds ? ` \u2022 ${Math.ceil(remainingSeconds / 60)}m left` : ''}
          </BText>
        </View>
        <IconButton icon="timer-outline" label="Sleep timer" onPress={onSetTimer} size={20} />
        <IconButton icon="play-skip-back" label="Previous verse" onPress={onPrev} size={20} />
        <IconButton
          icon={status === 'playing' ? 'pause-circle' : 'play-circle'}
          label={status === 'playing' ? 'Pause' : 'Play'}
          onPress={onToggle}
          size={38}
          color={t.accent}
          style={{ width: 48, height: 48 }}
        />
        <IconButton icon="play-skip-forward" label="Next verse" onPress={onNext} size={20} />
        <IconButton icon="close" label="Stop" onPress={onStop} size={20} />
      </View>
    </View>
  );
}
