import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { BottomTabBar, createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BText, IconButton, ProgressBar, fonts, space, useTheme } from "../beui";
import BookPickerScreen from "../screens/BookPickerScreen";
import CompareScreen from "../screens/CompareScreen";
import ProjectorScreen from "../screens/ProjectorScreen";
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
  Search: ["search", "search-outline"],
  Study: ["school", "school-outline"],
  Saved: ["bookmark", "bookmark-outline"],
  Settings: ["settings", "settings-outline"],
};

function MiniPlayer() {
  const t = useTheme();
  const player = useMiniPlayer((state) => state.player);
  if (!player) return null;
  const progress = player.index == null || player.index < 0 || !player.total
    ? 0
    : (player.index + 1) / player.total;

  return (
    <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line }}>
      <ProgressBar value={progress} style={{ borderRadius: 0 }} />
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.md, paddingVertical: 2, gap: space.xs }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <BText variant="caption" numberOfLines={1}>{player.title}</BText>
          <BText variant="caption" soft>
            {player.status === "paused" ? "Paused" : "Listening"}
            {player.index != null && player.index >= 0 ? ` · verse ${player.index + 1} of ${player.total}` : ""}
            {player.remainingSeconds ? ` · ${Math.ceil(player.remainingSeconds / 60)}m left` : ""}
          </BText>
        </View>
        <IconButton icon="timer-outline" label="Sleep timer" onPress={player.onSetTimer} size={19} />
        <IconButton icon="play-skip-back" label="Previous verse" onPress={player.onPrev} size={19} />
        <IconButton
          icon={player.status === "playing" ? "pause-circle" : "play-circle"}
          label={player.status === "playing" ? "Pause" : "Play"}
          onPress={player.onToggle}
          size={36}
          color={t.accent}
          style={{ width: 42, height: 42 }}
        />
        <IconButton icon="play-skip-forward" label="Next verse" onPress={player.onNext} size={19} />
        <IconButton icon="close" label="Stop" onPress={player.onStop} size={19} />
      </View>
    </View>
  );
}

function AppTabBar(props) {
  return (
    <View>
      <MiniPlayer />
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
          paddingTop: 6,
          paddingBottom: insets.bottom + 14,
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
          <View
            style={{
              minWidth: 38,
              height: 28,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 14,
              backgroundColor: focused ? t.accentSoft : "transparent",
            }}
          >
            <Ionicons
              name={TAB_ICONS[route.name][focused ? 0 : 1]}
              size={22}
              color={color}
            />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Bible" component={ReadScreen} />
      <Tab.Screen name="Stories" component={StoriesScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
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
        name="VerseCard"
        component={VerseCardScreen}
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen
        name="Projector"
        component={ProjectorScreen}
        options={{ animation: "fade" }}
      />
    </Stack.Navigator>
  );
}
