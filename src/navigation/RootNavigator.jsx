import React, { useEffect } from "react";
import Ionicons from "../beui/Icon";
import { Pressable, View } from "react-native";
import {
  BottomTabBar,
  createBottomTabNavigator,
} from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  BText,
  IconButton,
  ProgressBar,
  fonts,
  radius,
  space,
  useTheme,
} from "../beui";
import { getDailyBackground } from "../data/dailyBackgrounds";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { SPRING_PRESS } from "../styles/motion";
import DailyBackgroundImage from "../components/DailyBackgroundImage";
import BookPickerScreen from "../screens/BookPickerScreen";
import CompareScreen from "../screens/CompareScreen";
import ProjectorScreen from "../screens/ProjectorScreen";
import NoteEditorScreen from "../screens/NoteEditorScreen";
import PrayerEditorScreen from "../screens/PrayerEditorScreen";
import ReadScreen from "../screens/ReadScreen";
import SavedScreen from "../screens/SavedScreen";
import SearchScreen from "../screens/SearchScreen";
import SettingsScreen from "../screens/SettingsScreen";
import StoryMapScreen from "../screens/StoryMapScreen";
import StoriesScreen from "../screens/StoriesScreen";
import StoryScreen from "../screens/StoryScreen";
import StudyScreen from "../screens/StudyScreen";
import TodayScreen from "../screens/TodayScreen";
import VerseCardScreen from "../screens/VerseCardScreen";
import OnboardingScreen from "../screens/OnboardingScreen";
import { useMiniPlayer } from "../store/miniPlayer";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Today: ["sunny", "sunny-outline"],
  Bible: ["book", "book-outline"],
  Stories: ["film", "film-outline"],
  Study: ["school", "school-outline"],
  Saved: ["bookmark", "bookmark-outline"],
  Settings: ["settings", "settings-outline"],
};

function MiniPlayer({ onOpenBible }) {
  const t = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const player = useMiniPlayer((state) => state.player);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!player || player.status !== "playing" || reducedMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.4, { duration: 700 }),
        withTiming(1, { duration: 700 }),
      ),
      -1,
      true,
    );
  }, [player?.status, reducedMotion, pulse]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.85 + 0.15 * pulse.value }],
  }));

  if (!player) return null;
  const progress =
    player.index == null || player.index < 0 || !player.total
      ? 0
      : (player.index + 1) / player.total;

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInDown.duration(220)}
      exiting={reducedMotion ? undefined : FadeOutDown.duration(180)}
      style={{
        marginHorizontal: space.md,
        marginBottom: space.xs,
        borderRadius: 18,
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.line,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOpacity: t.mode === "dark" ? 0.35 : 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: space.sm,
          gap: space.xs,
        }}
      >
        <Pressable
          onPress={onOpenBible}
          accessibilityRole="button"
          accessibilityLabel={`Open player: ${player.title}`}
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
          }}
        >
          <DailyBackgroundImage
            source={getDailyBackground()}
            style={{ width: 44, height: 44, borderRadius: 12 }}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <BText variant="label" numberOfLines={1}>
              {player.title}
            </BText>
            <BText variant="caption" soft numberOfLines={1} style={{ fontSize: 12 }}>
              {player.status === "paused" ? "Paused" : "Listening"}
              {player.index != null && player.index >= 0
                ? ` \u00B7 ${player.index + 1}/${player.total}`
                : ""}
              {player.remainingSeconds
                ? ` \u00B7 ${Math.ceil(player.remainingSeconds / 60)}m`
                : ""}
            </BText>
          </View>
        </Pressable>
        <IconButton
          icon="play-skip-back"
          label="Previous verse"
          onPress={player.onPrev}
          size={18}
          style={{ width: 34, height: 34 }}
        />
        <Pressable
          onPress={player.onToggle}
          accessibilityRole="button"
          accessibilityLabel={player.status === "playing" ? "Pause" : "Play"}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: t.accent,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Ionicons
            name={player.status === "playing" ? "pause" : "play"}
            size={20}
            color={t.onAccent}
          />
        </Pressable>
        <IconButton
          icon="play-skip-forward"
          label="Next verse"
          onPress={player.onNext}
          size={18}
          style={{ width: 34, height: 34 }}
        />
        <IconButton
          icon="timer-outline"
          label="Sleep timer"
          onPress={player.onSetTimer}
          active={!!player.remainingSeconds}
          size={18}
          style={{ width: 34, height: 34 }}
        />
        <IconButton
          icon="close"
          label="Stop"
          onPress={player.onStop}
          size={18}
          style={{ width: 34, height: 34 }}
        />
      </View>
      <ProgressBar value={progress} style={{ borderRadius: 0, height: 3 }} />
    </Animated.View>
  );
}

function TabIcon({ name, focused, color }) {
  const reducedMotion = useReducedMotionPreference();
  const scale = useSharedValue(focused ? 1 : 0.94);

  useEffect(() => {
    scale.value = reducedMotion
      ? focused
        ? 1
        : 0.94
      : withSpring(focused ? 1.05 : 0.95, SPRING_PRESS);
  }, [focused, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          minWidth: 42,
          height: 30,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 15,
          backgroundColor: "transparent",
        },
        animStyle,
      ]}
    >
      <Ionicons name={name} size={24} color={color} strokeWidth={focused ? 2.1 : 1.75} />
    </Animated.View>
  );
}

function AppTabBar(props) {
  return (
    <View>
      <MiniPlayer onOpenBible={() => props.navigation.navigate("Bible")} />
      <BottomTabBar {...props} />
    </View>
  );
}

function Tabs() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      initialRouteName="Today"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        animation: "shift",
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.inkSoft,
        tabBarStyle: {
          backgroundColor: t.surface,
          borderTopColor: t.line,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 10,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: fonts.uiSemibold,
          fontWeight: "600",
          letterSpacing: 0.1,
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color }) => (
          <TabIcon
            name={TAB_ICONS[route.name][focused ? 0 : 1]}
            focused={focused}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Bible" component={ReadScreen} />
      <Tab.Screen name="Stories" component={StoriesScreen} />
      <Tab.Screen name="Study" component={StudyScreen} />
      <Tab.Screen name="Saved" component={SavedScreen} />
    </Tab.Navigator>
  );
}

function MainNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 280,
        gestureEnabled: true,
      }}
    >
      <Stack.Screen name="Tabs" component={Tabs} />
      <Stack.Screen
        name="BookPicker"
        component={BookPickerScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="Story" component={StoryScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen
        name="StoryMap"
        component={StoryMapScreen}
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen name="Compare" component={CompareScreen} />
      <Stack.Screen
        name="Search"
        component={SearchScreen}
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen
        name="VerseCard"
        component={VerseCardScreen}
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen
        name="NoteEditor"
        component={NoteEditorScreen}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="PrayerEditor"
        component={PrayerEditorScreen}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="Projector"
        component={ProjectorScreen}
        options={{ animation: "fade" }}
      />
    </Stack.Navigator>
  );
}

export default function RootNavigator({
  hasCompletedOnboarding,
  onOnboardingComplete,
}) {
  if (!hasCompletedOnboarding) {
    return (
      <Stack.Navigator
        initialRouteName="Onboarding"
        screenOptions={{
          headerShown: false,
          animation: "fade",
          gestureEnabled: false,
        }}
      >
        <Stack.Screen name="Onboarding">
          {(props) => (
            <OnboardingScreen
              {...props}
              onComplete={onOnboardingComplete}
            />
          )}
        </Stack.Screen>
      </Stack.Navigator>
    );
  }

  return <MainNavigator />;
}