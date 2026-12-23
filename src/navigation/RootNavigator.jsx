import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../beui";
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
import VerseCardScreen from "../screens/VerseCardScreen";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Bible: ["book", "book-outline"],
  Stories: ["film", "film-outline"],
  Search: ["search", "search-outline"],
  Study: ["school", "school-outline"],
  Saved: ["bookmark", "bookmark-outline"],
  Settings: ["settings", "settings-outline"],
};

function Tabs() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      initialRouteName="Bible"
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
