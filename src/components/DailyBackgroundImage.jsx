import React from "react";
import { Image, StyleSheet } from "react-native";

export default function DailyBackgroundImage({ source, style, onError }) {
  return (
    <Image
      source={source}
      resizeMode="cover"
      resizeMethod="auto"
      onError={onError}
      style={[StyleSheet.absoluteFillObject, style]}
    />
  );
}