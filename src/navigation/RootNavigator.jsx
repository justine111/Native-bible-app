import React, { useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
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
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { SPRING_PRESS } from "../styles/motion";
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
        borderRadius: radius.md,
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
      <ProgressBar value={progress} style={{ borderRadius: 0, height: 3 }} />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: space.md,
          paddingVertical: 6,
          gap: space.xs,
        }}
      >
        <Pressable
          onPress={onOpenBible}
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
          }}
        >
          <Animated.View
            style={[
              {
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor:
                  player.status === "playing" ? t.accent : t.inkSoft,
              },
              dotStyle,
            ]}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <BText variant="label" numberOfLines={1} style={{ fontSize: 13 }}>
              {player.title}
            </BText>
            <BText
              variant="caption"
              soft
              numberOfLines={1}
              style={{ fontSize: 12 }}
            >
              {player.status === "paused" ? "Paused" : "Listening"}
              {player.index != null && player.index >= 0
                ? ` · v.${player.index + 1}/${player.total}`
                : ""}
              {player.remainingSeconds
                ? ` · ${Math.ceil(player.remainingSeconds / 60)}m`
                : ""}
            </BText>
          </View>
        </Pressable>
        <IconButton
          icon="timer-outline"
          label="Sleep timer"
          onPress={player.onSetTimer}
          size={18}
          style={{ width: 34, height: 34 }}
        />
        <IconButton
          icon="play-skip-back"
          label="Previous verse"
          onPress={player.onPrev}
          size={18}
          style={{ width: 34, height: 34 }}
        />
        <IconButton
          icon={player.status === "playing" ? "pause-circle" : "play-circle"}
          label={player.status === "playing" ? "Pause" : "Play"}
          onPress={player.onToggle}
          size={34}
          color={t.accent}
          style={{ width: 40, height: 40 }}
        />
        <IconButton
          icon="play-skip-forward"
          label="Next verse"
          onPress={player.onNext}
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
    </Animated.View>
  );
}

function TabIcon({ name, focused, color }) {
  const t = useTheme();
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
          backgroundColor: focused ? t.accentSoft : "transparent",
        },
        animStyle,
      ]}
    >
      <Ionicons name={name} size={21} color={color} />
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
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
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
