import React from "react";
import { Image } from "react-native";

export default function DailyBackgroundImage({ source, style, onError }) {
  return (
    <Image
      source={source}
      resizeMode="cover"
      resizeMethod="resize"
      resizeMultiplier={3}
      onError={onError}
      style={style}
    />
  );
}
