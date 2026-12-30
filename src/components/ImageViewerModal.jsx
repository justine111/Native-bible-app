import React, { useEffect } from "react";
import { Modal, Pressable, StatusBar, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "../beui/Icon";
import { BText } from "../beui";

const MIN_SCALE = 1;
const MAX_SCALE = 4;

export default function ImageViewerModal({ image, visible, onClose }) {
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(MIN_SCALE);
  const savedScale = useSharedValue(MIN_SCALE);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    scale.value = MIN_SCALE;
    savedScale.value = MIN_SCALE;
    translateX.value = 0;
    translateY.value = 0;
  }, [image?.uri, visible, scale, savedScale, translateX, translateY]);

  const pinch = Gesture.Pinch()
    .onBegin(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = Math.max(MIN_SCALE, Math.min(MAX_SCALE, savedScale.value * event.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= MIN_SCALE) {
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    });

  const pan = Gesture.Pan()
    .onBegin(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
    })
    .onUpdate((event) => {
      if (scale.value > MIN_SCALE) {
        translateX.value = startX.value + event.translationX;
        translateY.value = startY.value + event.translationY;
      }
    });

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const zoomBy = (amount) => {
    const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale.value + amount));
    scale.value = withSpring(nextScale);
    savedScale.value = nextScale;
    if (nextScale === MIN_SCALE) {
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#000" }}>
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <GestureDetector gesture={Gesture.Simultaneous(pinch, pan)}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {image?.uri ? (
              <Animated.Image
                source={{ uri: image.uri }}
                resizeMode="contain"
                style={[{ width: "100%", height: "100%" }, imageStyle]}
              />
            ) : null}
          </View>
        </GestureDetector>

        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close image viewer"
          style={{
            position: "absolute",
            top: insets.top + 12,
            right: 18,
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(35,35,35,0.82)",
          }}
        >
          <Ionicons name="close" size={24} color="#fff" />
        </Pressable>

        <View
          style={{
            position: "absolute",
            bottom: insets.bottom + 18,
            alignSelf: "center",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
            <ZoomButton icon="remove" label="Zoom out" onPress={() => zoomBy(-0.5)} />
            <ZoomButton icon="add" label="Zoom in" onPress={() => zoomBy(0.5)} />
          </View>
          <BText variant="caption" style={{ color: "#fff" }}>Pinch to zoom · drag to move</BText>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomButton({ icon, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(35,35,35,0.82)",
      }}
    >
      <Ionicons name={icon} size={22} color="#fff" />
    </Pressable>
  );
}
