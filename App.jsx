import './global.css';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Uniwind } from 'uniwind';
import { ThemeProvider, useTheme } from './src/beui';
import RootNavigator from './src/navigation/RootNavigator';
import { useSettings, useSettingsHydrated } from './src/store/settings';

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
  const [splashPrevented, setSplashPrevented] = useState(false);
  const hydrated = useSettingsHydrated();
  const themeMode = useSettings((s) => s.themeMode);
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_400Regular,
    Fraunces_400Regular_Italic,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const appReady = hydrated && (fontsLoaded || fontError);

  useEffect(() => {
    let alive = true;
    SplashScreen.preventAutoHideAsync()
      .then(() => {
        if (alive) setSplashPrevented(true);
      })
      .catch((error) => {
        console.warn('Could not keep the splash screen visible.', error);
        if (alive) setSplashPrevented(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!splashPrevented || !appReady) return undefined;
    const frame = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch((error) => {
        console.warn('Could not hide the splash screen.', error);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [appReady, splashPrevented]);

  if (!appReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#06133C' }}>
        <StatusBar style="light" />
        <Image
          source={require('./assets/img/versea.jpg')}
          resizeMode="contain"
          style={{ width: 180, height: 180 }}
        />
        <ActivityIndicator color="#FFFFFF" style={{ marginTop: 24 }} />
        <Text style={{ color: '#FFFFFF', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 16, marginTop: 16 }}>
          Preparing Versea...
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
