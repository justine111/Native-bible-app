import React from 'react';
import { View } from 'react-native';
import { BText, ProgressBar, radius, space, useTheme } from '../beui';
import { IconButton, PlayButton } from './vui';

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
    <View
      style={{
        backgroundColor: t.surface,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        borderTopWidth: 1,
        borderColor: t.line,
        overflow: 'hidden',
      }}
    >
      <ProgressBar value={progress} style={{ borderRadius: 0 }} />
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.sm }}>
        <View>
          <BText variant="heading" numberOfLines={1}>
            {title}
          </BText>
          <BText variant="caption" soft>
            {status === 'paused' ? 'Paused' : 'Listening'}
            {reading ? ` \u2022 verse ${index + 1} of ${total}` : ''}
            {remainingSeconds ? ` \u2022 ${Math.ceil(remainingSeconds / 60)}m left` : ''}
          </BText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="timer-outline" label="Sleep timer" onPress={onSetTimer} size={20} variant="outline" active={!!remainingSeconds} />
          <IconButton icon="play-skip-back" label="Previous verse" onPress={onPrev} size={22} />
          <PlayButton playing={status === 'playing'} onPress={onToggle} />
          <IconButton icon="play-skip-forward" label="Next verse" onPress={onNext} size={22} />
          <IconButton icon="close" label="Stop" onPress={onStop} size={20} variant="outline" />
        </View>
      </View>
    </View>
  );
}
