import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useTheme } from "../beui";
import BookPickerScreen from "../screens/BookPickerScreen";
import ReadScreen from "../screens/ReadScreen";
import SavedScreen from "../screens/SavedScreen";
import SearchScreen from "../screens/SearchScreen";
import SettingsScreen from "../screens/SettingsScreen";
import StoriesScreen from "../screens/StoriesScreen";
import StoryScreen from "../screens/StoryScreen";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Bible: ["book", "book-outline"],
  Stories: ["film", "film-outline"],
  Search: ["search", "search-outline"],
  Saved: ["bookmark", "bookmark-outline"],
  Settings: ["settings", "settings-outline"],
};

function Tabs() {
  const t = useTheme();
  return (
    <Tab.Navigator
      initialRouteName="Bible"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.inkSoft,
        tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.line },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons
            name={TAB_ICONS[route.name][focused ? 0 : 1]}
            size={size}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen name="Bible" component={ReadScreen} />
      <Tab.Screen name="Stories" component={StoriesScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Saved" component={SavedScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={Tabs} />
      <Stack.Screen
        name="BookPicker"
        component={BookPickerScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="Story" component={StoryScreen} />
    </Stack.Navigator>
  );
}
