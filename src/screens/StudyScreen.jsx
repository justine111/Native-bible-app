import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Ionicons from "../beui/Icon";
import { useFocusEffect } from '@react-navigation/native';
import {
  BText,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InfoBox,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  radius,
  space,
  useTheme,
} from '../beui';
import { PlanSummary, TodayReadings } from '../components/PlanCards';
import { BOOKS, formatRef } from '../data/books';
import { DEFAULT_VERSION } from '../data/versions';
import {
  hydrateVerseText,
  listDueMemorizedVerses,
  listMemorizedVerses,
  recordMemoryReview,
  setPlanChapterCompleted,
  startReadingPlan,
} from '../db/queries';
import { getCatchUpReading } from '../services/readingPlan';
import { isOnlineVersion } from '../services/onlineBible';
import { useVersions } from '../hooks/useVersions';
import { useSettings } from '../store/settings';
import { AppAlert as Alert } from '../services/appDialog';

const PLAN_DURATIONS = [90, 180, 365];
const TOPICS = ['faith', 'love', 'prayer', 'hope', 'peace', 'forgiveness', 'wisdom', 'courage', 'grace', 'joy'];
const TOPIC_ICONS = {
  faith: 'book-outline',
  love: 'heart-outline',
  prayer: 'hand-left-outline',
  hope: 'sunny-outline',
  peace: 'leaf-outline',
  forgiveness: 'refresh-outline',
  wisdom: 'bulb-outline',
  courage: 'flame-outline',
  grace: 'star-outline',
  joy: 'happy-outline',
};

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
  const { versions } = useVersions();
  const onlineVersion = isOnlineVersion(version) &&
    !versions.find((item) => item.id === version)?.offlineAvailable;
  const [tab, setTab] = useState('memory');
  const [due, setDue] = useState([]);
  const [memorized, setMemorized] = useState([]);
  const [revealed, setRevealed] = useState({});
  const [topicQuery, setTopicQuery] = useState('');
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
      const [due, memorized] = onlineVersion
        ? await Promise.all([
            hydrateVerseText(version, dueVerses),
            hydrateVerseText(version, allVerses),
          ])
        : [dueVerses, allVerses];
      setDue(due);
      setMemorized(memorized);
      setPlan(reading);
      setLoadError(null);
    } catch (error) {
      setLoadError(error);
    }
  }, [version, onlineVersion]);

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
  const visibleTopics = TOPICS.filter((topic) =>
    topic.includes(topicQuery.trim().toLowerCase())
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.lg }}>
        <BText variant="display">Study</BText>
        {loadError ? (
          <BText variant="caption" color={t.danger}>
            Could not load study data: {String(loadError.message || loadError)}
          </BText>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {[
            { key: 'memory', title: 'Review', value: due.length, detail: 'due today' },
            { key: 'plan', title: 'Plan', value: plan?.readings.length ?? 'Start', detail: 'chapters today' },
            { key: 'topics', title: 'Topics', value: TOPICS.length, detail: 'to explore' },
          ].map((item) => (
            <Card
              key={item.key}
              size="compact"
              onPress={() => setTab(item.key)}
              style={{ flex: 1, minWidth: 0 }}
            >
              <CardContent style={{ gap: 2, padding: space.sm }}>
                <BText variant="caption" soft numberOfLines={1}>{item.title}</BText>
                <BText variant="heading" numberOfLines={1}>{item.value}</BText>
                <BText variant="caption" soft numberOfLines={1} style={{ fontSize: 11 }}>{item.detail}</BText>
              </CardContent>
            </Card>
          ))}
        </View>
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
                <PlanSummary plan={plan} />
                {plan.readings.length ? (
                  <TodayReadings
                    readings={plan.readings}
                    busy={busy}
                    onFinish={finishChapter}
                    onRead={(book, chapter) => openReading(book, chapter)}
                  />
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
                ? `Your online version is selected. Topics search the bundled ${DEFAULT_VERSION.toUpperCase()} text.`
                : 'Search topics against the selected offline Bible version.'}
            </BText>
            <View
              style={{
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: t.line,
                backgroundColor: t.surface,
                overflow: 'hidden',
              }}
            >
              <TextInput
                accessibilityLabel="Filter study topics"
                placeholder="Find a topic"
                placeholderTextColor={t.inkSoft}
                value={topicQuery}
                onChangeText={setTopicQuery}
                autoCapitalize="none"
                autoCorrect={false}
                style={{
                  minHeight: 48,
                  paddingHorizontal: space.md,
                  color: t.ink,
                  backgroundColor: t.surface,
                  fontSize: 15,
                }}
              />
              {visibleTopics.map((topic, index) => (
                <Pressable
                  key={topic}
                  accessibilityRole="button"
                  accessibilityLabel={`Search the Bible for ${topic}`}
                  onPress={() => navigation.navigate('Search', {
                    query: topic,
                    version: onlineVersion ? DEFAULT_VERSION : version,
                  })}
                  style={({ pressed }) => ({
                    minHeight: 58,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    paddingHorizontal: space.lg,
                    backgroundColor: pressed ? t.surfaceAlt : 'transparent',
                    borderBottomWidth: index === visibleTopics.length - 1 ? 0 : 1,
                    borderBottomColor: t.line,
                  })}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: t.accentSoft,
                    }}
                  >
                    <Ionicons name={TOPIC_ICONS[topic]} size={19} color={t.accent} />
                  </View>
                  <BText variant="heading" style={{ flex: 1 }}>
                    {topic[0].toUpperCase() + topic.slice(1)}
                  </BText>
                  <Ionicons name="chevron-forward" size={18} color={t.inkSoft} />
                </Pressable>
              ))}
              {!visibleTopics.length ? (
                <BText variant="caption" soft style={{ padding: space.md }}>No study topics match.</BText>
              ) : null}
            </View>
            <InfoBox title="Cross-reference library" icon="git-compare-outline">
              No cross-reference dataset is bundled. References from the existing story catalog are available in Stories; an authorized cross-reference file can be added later.
            </InfoBox>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}