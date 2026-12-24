import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import {
  BText,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  space,
  useTheme,
} from '../beui';
import { Button } from '../components/vui';
import { BOOKS, formatRef } from '../data/books';
import {
  listDueMemorizedVerses,
  listMemorizedVerses,
  recordMemoryReview,
  setPlanChapterCompleted,
  startReadingPlan,
} from '../db/queries';
import { getCatchUpReading } from '../services/readingPlan';
import { useSettings } from '../store/settings';

const PLAN_DURATIONS = [90, 180, 365];
const TOPICS = ['faith', 'love', 'prayer', 'hope', 'peace', 'forgiveness', 'wisdom', 'courage', 'grace', 'joy'];

function verseHint(text, reveal) {
  const words = text.split(/(\s+)/);
  let wordIndex = 0;
  return words.map((word) => {
    if (!word.trim()) return word;
    const show = reveal || wordIndex % 3 !== 1;
    const result = show ? word : `${word[0]}${'_'.repeat(Math.max(2, Math.min(7, word.length - 1)))}`;
    wordIndex += 1;
    return result;
  }).join('');
}

export default function StudyScreen({ navigation, route }) {
  const t = useTheme();
  const version = useSettings((state) => state.version);
  const onlineVersion = version.startsWith('yv:');
  const [tab, setTab] = useState('memory');
  const [due, setDue] = useState([]);
  const [memorized, setMemorized] = useState([]);
  const [revealed, setRevealed] = useState({});
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [dueVerses, allVerses, reading] = await Promise.all([
        listDueMemorizedVerses(version),
        listMemorizedVerses(version),
        getCatchUpReading(),
      ]);
      setDue(dueVerses);
      setMemorized(allVerses);
      setPlan(reading);
      setLoadError(null);
    } catch (error) {
      setLoadError(error);
    }
  }, [version]);

  useFocusEffect(useCallback(() => {
    refresh();
  }, [refresh]));

  React.useEffect(() => {
    if (route.params?.tab === 'plan') setTab('plan');
  }, [route.params?.tab]);

  const openReading = (book, chapter, verse) => navigation.navigate('Tabs', {
    screen: 'Bible',
    params: { book, chapter, verse },
  });

  const review = async (item, recalled) => {
    try {
      await recordMemoryReview(item.book, item.chapter, item.verse, recalled);
      await refresh();
    } catch (error) {
      setLoadError(error);
    }
  };

  const finishChapter = async (item) => {
    setBusy(true);
    try {
      await setPlanChapterCompleted(item.book, item.chapter, true);
      await refresh();
    } catch (error) {
      setLoadError(error);
    } finally {
      setBusy(false);
    }
  };

  const activePlan = async (days) => {
    try {
      await startReadingPlan(days);
      await refresh();
    } catch (error) {
      setLoadError(error);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}>
        <BText variant="display">Study</BText>
        {loadError ? (
          <BText variant="caption" color={t.danger}>
            Could not load study data: {String(loadError.message || loadError)}
          </BText>
        ) : null}
        <Tabs value={tab} onValueChange={setTab} variant="segment">
          <TabsList className="w-full" stretch>
            <TabsTrigger value="memory">Memorize</TabsTrigger>
            <TabsTrigger value="plan">Reading plan</TabsTrigger>
            <TabsTrigger value="topics">Topics</TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === 'memory' ? (
          <View style={{ gap: space.md }}>
            <BText variant="caption" soft>Review is scheduled locally. Missed reviews remain due until you practice them.</BText>
            {!memorized.length ? (
              <EmptyState icon="school-outline" title="No memory verses yet" body="Open a verse and choose Memorize to add it to your review queue." />
            ) : !due.length ? (
              <Card variant="muted">
                <CardContent>
                  <BText variant="heading">You’re caught up</BText>
                  <BText variant="caption" soft style={{ marginTop: space.xs }}>
                    {memorized.length} verse{memorized.length === 1 ? '' : 's'} in your review deck.
                  </BText>
                </CardContent>
              </Card>
            ) : due.map((item) => {
              const key = `${item.book}:${item.chapter}:${item.verse}`;
              const show = !!revealed[key];
              return (
                <Card key={key} size="compact">
                  <CardHeader>
                    <CardTitle>{formatRef(item.book, item.chapter, item.verse)}</CardTitle>
                  </CardHeader>
                  <CardContent style={{ gap: space.sm }}>
                    <BText variant="body" style={{ color: t.ink }}>
                      {item.text ? verseHint(item.text, show) : 'This translation is not stored offline.'}
                    </BText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                      <Button
                        small
                        variant="soft"
                        label={show ? 'Hide words' : 'First-letter hint'}
                        onPress={() => setRevealed((state) => ({ ...state, [key]: !show }))}
                      />
                      <Button small variant="ghost" label="Read verse" onPress={() => openReading(item.book, item.chapter, item.verse)} />
                    </View>
                    {show ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                        <Button small label="Got it" onPress={() => review(item, true)} />
                        <Button small variant="soft" label="Practice again" onPress={() => review(item, false)} />
                      </View>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </View>
        ) : null}

        {tab === 'plan' ? (
          <View style={{ gap: space.md }}>
            <BText variant="caption" soft>Missed days are absorbed into the remaining schedule automatically. Progress stays on this device.</BText>
            {!plan ? (
              <Card size="compact">
                <CardHeader><CardTitle>Read through the Bible</CardTitle></CardHeader>
                <CardContent style={{ gap: space.md }}>
                  <BText variant="caption" soft>Choose a target. The app adjusts the daily chapter count when you fall behind.</BText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    {PLAN_DURATIONS.map((days) => (
                      <Button key={days} variant="soft" label={`${days} days`} onPress={() => activePlan(days)} />
                    ))}
                  </View>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card variant="muted" size="compact">
                  <CardContent style={{ gap: space.xs }}>
                    <BText variant="heading">{plan.completedCount} / {plan.totalCount} chapters</BText>
                    <BText variant="caption" soft>{plan.readings.length} chapters today · {plan.daysLeft} days remaining</BText>
                    <View accessibilityLabel="Reading activity for the last seven days" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
                      {plan.readDays.map((day, index) => (
                        <View key={`${day.accessibleLabel}:${index}`} accessibilityLabel={`${day.accessibleLabel}: ${day.read ? 'read' : 'not read'}`} style={{ alignItems: 'center', gap: space.xs }}>
                          <View style={{
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: day.read ? t.accent : t.surface,
                            borderWidth: day.isToday ? 2 : 1,
                            borderColor: day.isToday ? t.accentWarm : t.line,
                          }}>
                            {day.read ? <Ionicons name="checkmark" size={16} color={t.onAccent} /> : null}
                          </View>
                          <BText variant="caption" soft>{day.label}</BText>
                        </View>
                      ))}
                    </View>
                  </CardContent>
                </Card>
                {plan.readings.length ? (
                  <Card size="compact">
                    <CardHeader><CardTitle>Today’s chapters</CardTitle></CardHeader>
                    <CardContent style={{ gap: space.sm }}>
                      {plan.readings.map((item, index) => (
                        <View
                          key={`${item.book}:${item.chapter}`}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.sm,
                            paddingTop: index ? space.sm : 0,
                            borderTopWidth: index ? 1 : 0,
                            borderTopColor: t.line,
                          }}
                        >
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityLabel={`Mark ${BOOKS[item.book - 1].name} ${item.chapter} complete`}
                            accessibilityState={{ checked: false, disabled: busy }}
                            disabled={busy}
                            onPress={() => finishChapter(item)}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 }}
                          >
                            <Ionicons name="ellipse-outline" size={22} color={t.inkSoft} />
                            <BText variant="label" style={{ flex: 1 }}>
                              {BOOKS[item.book - 1].name} {item.chapter}
                            </BText>
                          </Pressable>
                          <Button small variant="ghost" label="Read" onPress={() => openReading(item.book, item.chapter)} />
                        </View>
                      ))}
                    </CardContent>
                  </Card>
                ) : (
                  <Card size="compact" variant="muted">
                    <CardContent><BText variant="heading">Plan complete</BText><BText variant="caption" soft>Congratulations on finishing the reading plan.</BText></CardContent>
                  </Card>
                )}
                <Button
                  variant="ghost"
                  label="Restart plan"
                  onPress={() => Alert.alert(
                    'Restart reading plan?',
                    'This clears the plan’s chapter progress and starts again.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Restart', style: 'destructive', onPress: () => activePlan(plan.durationDays) },
                    ]
                  )}
                />
              </>
            )}
          </View>
        ) : null}

        {tab === 'topics' ? (
          <View style={{ gap: space.md }}>
            <BText variant="caption" soft>
              {onlineVersion
                ? 'Select a bundled or imported version to search topics offline.'
                : 'Search topics against the selected offline Bible version.'}
            </BText>
            {TOPICS.map((topic) => (
              <Card
                key={topic}
                size="compact"
                accessibilityRole={onlineVersion ? undefined : 'button'}
                onPress={onlineVersion
                  ? undefined
                  : () => navigation.navigate('Tabs', { screen: 'Search', params: { query: topic } })}
                style={onlineVersion ? { opacity: 0.55 } : undefined}
              >
                <CardHeader><CardTitle>{topic[0].toUpperCase() + topic.slice(1)}</CardTitle></CardHeader>
              </Card>
            ))}
            <Card variant="muted" size="compact">
              <CardContent>
                <BText variant="label">Cross-reference library</BText>
                <BText variant="caption" soft style={{ marginTop: space.xs }}>
                  No cross-reference dataset is bundled. References from the existing story catalog are available in Stories; an authorized cross-reference file can be added later.
                </BText>
              </CardContent>
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
