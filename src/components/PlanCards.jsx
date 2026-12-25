import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { BText, Card, CardContent, CardHeader, CardTitle, space, useTheme } from '../beui';
import { BOOKS } from '../data/books';
import { getCategory } from '../data/bookCategories';
import { Button } from './vui';
import { Pressable } from 'react-native';

const SIZE = 92;
const STROKE = 9;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export function CategoryBadge({ book, size = 44 }) {
  const t = useTheme();
  const c = getCategory(book, t.mode);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={c.icon} size={size * 0.5} color={c.fg} />
    </View>
  );
}

// Progress ring, chapter count and the last seven days.
export function PlanSummary({ plan }) {
  const t = useTheme();
  const pct = plan.totalCount ? plan.completedCount / plan.totalCount : 0;
  return (
    <Card size="compact">
      <CardContent style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${Math.round(pct * 100)} percent of the plan complete`}
            style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}
          >
            <Svg width={SIZE} height={SIZE}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={t.line} strokeWidth={STROKE} fill="none" />
              <Circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                stroke={t.accent}
                strokeWidth={STROKE}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${CIRC * pct} ${CIRC}`}
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              />
            </Svg>
            <BText variant="title" style={{ position: 'absolute' }}>
              {Math.round(pct * 100)}%
            </BText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <BText variant="title">
              {plan.completedCount} / {plan.totalCount}
            </BText>
            <BText variant="caption" soft>
              chapters read
            </BText>
            <BText variant="caption" soft style={{ marginTop: space.xs }}>
              {plan.readings.length} chapters today {'\u00B7'} {plan.daysLeft} days left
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
              style={{ alignItems: 'center', gap: space.xs }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: day.read ? t.accent : t.surface,
                  borderWidth: day.isToday ? 2 : 1,
                  borderColor: day.isToday ? t.accentWarm : t.line,
                }}
              >
                {day.read ? <Ionicons name="checkmark" size={16} color={t.onAccent} /> : null}
              </View>
              <BText variant="caption" soft>
                {day.label}
              </BText>
            </View>
          ))}
        </View>
      </CardContent>
    </Card>
  );
}

// Today's chapters, each with its category icon, a check button and a Read button.
export function TodayReadings({ readings, busy, onFinish, onRead }) {
  const t = useTheme();
  return (
    <Card size="compact">
      <CardHeader>
        <CardTitle>Today{'\u2019'}s reading</CardTitle>
      </CardHeader>
      <CardContent style={{ gap: space.md }}>
        {readings.map((item) => {
          const name = BOOKS[item.book - 1].name;
          const c = getCategory(item.book, t.mode);
          return (
            <View key={`${item.book}:${item.chapter}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <CategoryBadge book={item.book} />
              <View style={{ flex: 1 }}>
                <BText variant="caption" color={c.fg} style={{ fontWeight: '700' }}>
                  {c.label}
                </BText>
                <BText variant="heading" numberOfLines={1}>
                  {name} {item.chapter}
                </BText>
              </View>
              <Button small variant="soft" label="Read" onPress={() => onRead(item.book, item.chapter)} />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={`Mark ${name} ${item.chapter} complete`}
                accessibilityState={{ checked: false, disabled: busy }}
                disabled={busy}
                onPress={() => onFinish(item)}
                hitSlop={4}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  borderWidth: 1.5,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: busy ? 0.5 : 1,
                }}
              >
                <Ionicons name="checkmark" size={20} color={t.inkSoft} />
              </Pressable>
            </View>
          );
        })}
      </CardContent>
    </Card>
  );
}
