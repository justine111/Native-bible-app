import React from "react";
import { View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { BText, radius, space, useTheme } from "../beui";

export default function StoryRegionMap({ mapInfo, height = 176 }) {
  const t = useTheme();
  return (
    <View
      style={{
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.line,
        backgroundColor: t.surface,
        padding: space.sm,
        gap: space.xs,
      }}
    >
      <Svg viewBox="0 0 320 190" width="100%" height={height}>
        <Path
          d="M10 55 C45 25 73 37 96 53 C116 66 137 51 155 44 C173 38 181 57 195 60 C209 63 228 49 244 55 C266 65 270 87 301 88 L310 174 L20 178 C33 147 23 119 12 96 Z"
          fill={t.surfaceAlt}
        />
        <Path
          d="M28 105 C65 87 78 79 105 85 C125 89 141 103 166 100 C185 98 206 81 222 85 C239 88 250 104 284 105"
          fill="none"
          stroke={t.line}
          strokeWidth={2}
          strokeDasharray="5 6"
        />
        <Circle cx={mapInfo.x} cy={mapInfo.y} r={14} fill={t.accentSoft} />
        <Circle cx={mapInfo.x} cy={mapInfo.y} r={6} fill={t.accent} />
        <SvgText
          x={mapInfo.x}
          y={mapInfo.y - 20}
          fill={t.ink}
          fontSize={12}
          fontWeight="600"
          textAnchor="middle"
        >
          {mapInfo.label}
        </SvgText>
      </Svg>
      <BText variant="caption" soft>
        Schematic context only — approximate biblical region.
      </BText>
    </View>
  );
}