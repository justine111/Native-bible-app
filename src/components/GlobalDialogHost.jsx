import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { BText, radius, space, useTheme } from '../beui';
import { useAppDialogStore } from '../services/appDialog';

export default function GlobalDialogHost() {
  const t = useTheme();
  const dialog = useAppDialogStore((state) => state.dialog);
  const close = useAppDialogStore((state) => state.close);
  const cancel = dialog?.buttons.find((button) => button.style === 'cancel');

  return (
    <Modal
      visible={Boolean(dialog)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (cancel) {
          close();
          cancel.onPress?.();
        }
      }}
    >
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: space.lg,
          backgroundColor: t.scrim,
        }}
      >
        {dialog ? (
          <View
            accessibilityViewIsModal
            style={{
              width: '100%',
              maxWidth: 460,
              maxHeight: '80%',
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: t.line,
              padding: space.lg,
              gap: space.md,
              backgroundColor: t.surface,
            }}
          >
            <BText variant="heading">{dialog.title}</BText>
            {dialog.message ? (
              <ScrollView>
                <BText variant="body" soft>{dialog.message}</BText>
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm }}>
              {dialog.buttons.map((button, index) => {
                const destructive = button.style === 'destructive';
                const cancelButton = button.style === 'cancel';
                return (
                  <Pressable
                    key={`${button.text}-${index}`}
                    onPress={() => {
                      close();
                      button.onPress?.();
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      minHeight: 44,
                      minWidth: 72,
                      justifyContent: 'center',
                      alignItems: 'center',
                      paddingHorizontal: space.md,
                      borderRadius: radius.pill,
                      backgroundColor: cancelButton ? 'transparent' : t.accentSoft,
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <BText
                      variant="label"
                      color={destructive ? t.danger : cancelButton ? t.inkSoft : t.accent}
                    >
                      {button.text}
                    </BText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
