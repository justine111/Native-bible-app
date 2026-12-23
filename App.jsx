import './global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Literata_400Regular, Literata_600SemiBold } from '@expo-google-fonts/literata';
import { Uniwind } from 'uniwind';
import { ThemeProvider, useTheme } from './src/beui';
import RootNavigator from './src/navigation/RootNavigator';
import { useSettings, useSettingsHydrated } from './src/store/settings';

SplashScreen.preventAutoHideAsync();
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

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

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (!hydrated || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#071B53' }}>
        <StatusBar style="light" />
        <Image
          source={require('./assets/img/versea.png')}
          resizeMode="contain"
          style={{ width: 180, height: 180 }}
        />
        <ActivityIndicator color="#FFFFFF" style={{ marginTop: 24 }} />
        <Text style={{ color: '#FFFFFF', fontSize: 16, marginTop: 16 }}>
          Preparing your Bible...
        </Text>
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
