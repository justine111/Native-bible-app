import React from 'react';
import { View } from 'react-native';
import {
  BText,
  Sheet,
  space,
} from '../beui';
import { Button } from './vui';

const OPTIONS = [15, 30, 45, 60];

export default function SleepTimerSheet({ visible, onClose, onSet, onCancel, remainingSeconds }) {
  const remainingLabel = remainingSeconds
    ? `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')} remaining`
    : null;

  return (
    <Sheet visible={visible} onClose={onClose} title="Sleep timer">
      {remainingLabel ? (
        <BText variant="caption" soft style={{ marginBottom: space.md }}>
          {remainingLabel}
        </BText>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {OPTIONS.map((minutes) => (
          <Button
            key={minutes}
            variant="soft"
            label={`${minutes} min`}
            onPress={() => {
              onSet(minutes);
              onClose();
            }}
          />
        ))}
        {remainingSeconds ? (
          <Button
            variant="ghost"
            label="Cancel timer"
            onPress={() => {
              onCancel();
              onClose();
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
