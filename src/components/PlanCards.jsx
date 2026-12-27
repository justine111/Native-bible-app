import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  LinearTransition,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import Ionicons from '../beui/Icon';
import { BText, radius, space, useTheme } from '../beui';
import { BOOKS } from '../data/books';
import { getCategory } from '../data/bookCategories';
import { useReducedMotionPreference } from '../hooks/use-reduced-motion';
import { Button } from './vui';

const SIZE = 80;
const STROKE = 7;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const withCommas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// A small rounded square with the category icon (Law, Wisdom, Gospels and so on).
export function CategoryBadge({ book, size = 38 }) {
  const t = useTheme();
  const c = getCategory(book, t.mode);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={c.icon} size={size * 0.52} color={c.fg} />
    </View>
  );
}

function Panel({ children, style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: t.line,
          backgroundColor: t.surface,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// Progress ring, chapter count and the last seven days.
export function PlanSummary({ plan }) {
  const t = useTheme();
  const reduced = useReducedMotionPreference();
  const pct = plan.totalCount ? plan.completedCount / plan.totalCount : 0;
  const progress = useSharedValue(reduced ? pct : 0);

  useEffect(() => {
    progress.value = reduced ? pct : withTiming(pct, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [pct, reduced, progress]);

  const ringProps = useAnimatedProps(() => ({
    strokeDasharray: [CIRC * progress.value, CIRC],
  }));

  return (
    <Panel style={{ padding: space.lg, gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${Math.round(pct * 100)} percent of the plan complete`}
          style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}
        >
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={t.surfaceAlt} strokeWidth={STROKE} fill="none" />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke={t.accent}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              animatedProps={ringProps}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          </Svg>
          <BText variant="label" style={{ position: 'absolute', fontSize: 17 }}>
            {Math.round(pct * 100)}%
          </BText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <BText variant="title">
            {withCommas(plan.completedCount)} of {withCommas(plan.totalCount)}
          </BText>
          <BText variant="caption" soft>
            chapters read
          </BText>
          <BText variant="caption" soft>
            {plan.daysLeft} days left {'\u00B7'} {plan.readings.length} {plan.readings.length === 1 ? 'chapter' : 'chapters'} today
          </BText>
        </View>
      </View>
      <View
        accessibilityLabel="Reading activity for the last seven days"
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      >
        {plan.readDays.map((day, index) => (
          <View
            key={`${day.accessibleLabel}:${index}`}
            accessibilityLabel={`${day.accessibleLabel}: ${day.read ? 'read' : 'not read'}`}
            style={{ alignItems: 'center', gap: 6, minWidth: 32 }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: day.read ? t.accent : 'transparent',
                borderWidth: day.read ? 0 : day.isToday ? 1.5 : 1,
                borderColor: day.isToday ? t.accent : t.line,
              }}
            >
              {day.read ? <Ionicons name="checkmark" size={15} color={t.onAccent} strokeWidth={2.75} /> : null}
            </View>
            <BText variant="caption" soft style={{ fontSize: 11 }}>
              {day.label}
            </BText>
          </View>
        ))}
      </View>
    </Panel>
  );
}

function ReadingRow({ item, last, busy, pending, onFinish, onRead, reduced }) {
  const t = useTheme();
  const c = getCategory(item.book, t.mode);
  const name = BOOKS[item.book - 1].name;
  const done = pending;
  const outline = t.mode === 'dark' ? '#3A4560' : '#C7CCD6';
  return (
    <Animated.View
      exiting={reduced ? undefined : FadeOut.duration(220)}
      layout={reduced ? undefined : LinearTransition.duration(220)}
    >
      <Pressable
        onPress={() => onRead(item.book, item.chapter)}
        accessibilityRole="button"
        accessibilityLabel={`Read ${name} ${item.chapter}`}
        style={({ pressed }) => ({
          minHeight: 62,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingLeft: space.lg,
          paddingRight: space.xs,
          backgroundColor: pressed ? t.surfaceAlt : 'transparent',
          borderBottomWidth: last ? 0 : 1,
          borderBottomColor: t.line,
        })}
      >
        <CategoryBadge book={item.book} />
        <View style={{ flex: 1 }}>
          <BText variant="heading" numberOfLines={1}>
            {name} {item.chapter}
          </BText>
          <BText variant="caption" color={c.fg} style={{ fontWeight: '600' }}>
            {c.label}
          </BText>
        </View>
        <Pressable
          onPress={() => onFinish(item)}
          disabled={busy || done}
          accessibilityRole="checkbox"
          accessibilityLabel={`Mark ${name} ${item.chapter} complete`}
          accessibilityState={{ checked: done, disabled: busy }}
          style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: done ? t.accent : 'transparent',
              borderWidth: done ? 0 : 1.5,
              borderColor: outline,
            }}
          >
            {done ? <Ionicons name="checkmark" size={16} color={t.onAccent} strokeWidth={2.75} /> : null}
          </View>
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

// Today's chapters as one grouped list. Tap a row to read it, tap the circle to check it off.
export function TodayReadings({ readings, busy, onFinish, onRead }) {
  const reduced = useReducedMotionPreference();
  const [pending, setPending] = useState({});

  const finish = async (item) => {
    const key = `${item.book}:${item.chapter}`;
    setPending((state) => ({ ...state, [key]: true }));
    try {
      await onFinish(item);
    } finally {
      setPending((state) => ({ ...state, [key]: false }));
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <BText variant="title" style={{ fontSize: 20 }}>
          Today
        </BText>
        <BText variant="caption" soft>
          {readings.length} to read
        </BText>
      </View>
      <Panel>
        {readings.map((item, index) => (
          <ReadingRow
            key={`${item.book}:${item.chapter}`}
            item={item}
            last={index === readings.length - 1}
            busy={busy}
            pending={!!pending[`${item.book}:${item.chapter}`]}
            onFinish={finish}
            onRead={onRead}
            reduced={reduced}
          />
        ))}
      </Panel>
    </View>
  );
}