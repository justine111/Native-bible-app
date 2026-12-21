import './global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Literata_400Regular, Literata_600SemiBold } from '@expo-google-fonts/literata';
import { Uniwind } from 'uniwind';
import { ThemeProvider, useTheme } from './src/beui';
import RootNavigator from './src/navigation/RootNavigator';
import { useSettings, useSettingsHydrated } from './src/store/settings';

function Shell() {
  const t = useTheme();
  const themeMode = useSettings((s) => s.themeMode);
  useEffect(() => {
    Uniwind.setTheme(themeMode);
  }, [themeMode]);
  const base = t.mode === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: t.accent,
      background: t.bg,
      card: t.surface,
      text: t.ink,
      border: t.line,
    },
  };
  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
      <RootNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  const hydrated = useSettingsHydrated();
  const themeMode = useSettings((s) => s.themeMode);
  const [fontsLoaded, fontError] = useFonts({ Literata_400Regular, Literata_600SemiBold });

  if (!hydrated || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={themeMode}>
        <Shell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
