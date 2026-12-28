import './global.css';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Defs, LinearGradient, Path, Stop, Svg } from 'react-native-svg';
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
import { ThemeProvider, fonts, useTheme } from './src/beui';
import RootNavigator from './src/navigation/RootNavigator';
import { useSettings, useSettingsHydrated } from './src/store/settings';
import { useReducedMotionPreference } from './src/hooks/use-reduced-motion';
import { hasCompletedOnboarding } from './src/services/onboarding';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function Shell({ onboardingCompleted, onOnboardingComplete }) {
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
      <RootNavigator
        hasCompletedOnboarding={onboardingCompleted}
        onOnboardingComplete={onOnboardingComplete}
      />
    </NavigationContainer>
  );
}

function VerseaSplash({ exiting }) {
  const t = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotionPreference();

  const deepWater = t.mode === 'dark' ? '#072226' : '#0b383d';
  const midWater = t.accent || '#17686b';
  const foamHighlight = t.secondary || '#9ee6dc';
  const crestEdge = t.onAccent || '#e8fffb';

  const enterProgress = useSharedValue(0);
  const exitProgress = useSharedValue(0);

  useEffect(() => {
    enterProgress.value = withTiming(1, {
      duration: reducedMotion ? 0 : 950,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
  }, [enterProgress, reducedMotion]);

  useEffect(() => {
    if (!exiting) return;
    exitProgress.value = withTiming(1, {
      duration: reducedMotion ? 0 : 680,
      easing: Easing.bezier(0.32, 0, 0.18, 1),
    });
  }, [exiting, exitProgress, reducedMotion]);

  const splashStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exitProgress.value, [0, 0.85, 1], [1, 1, 0]),
  }));

  const splashTranslateStyle = useAnimatedStyle(() => {
    const enterY = interpolate(enterProgress.value, [0, 1], [-screenHeight * 0.35, 0]);
    const exitY = interpolate(exitProgress.value, [0, 1], [0, -(screenHeight + 240)]);
    return {
      transform: [{ translateY: enterY + exitY }],
    };
  });

  const waveStyle = useAnimatedStyle(() => {
    const enterY = interpolate(enterProgress.value, [0, 1], [-180, 0]);
    const sweepUpY = interpolate(exitProgress.value, [0, 1], [0, -(screenHeight * 0.45)]);
    return {
      transform: [{ translateY: enterY + sweepUpY }],
    };
  });

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFillObject,
        { backgroundColor: deepWater },
        splashStyle,
        splashTranslateStyle,
      ]}
    >
      <StatusBar style="light" />

      <View style={styles.topWash}>
        <Svg width="100%" height="240" viewBox="0 0 400 240" preserveAspectRatio="none">
          <Path
            d="M0 0 L400 0 L400 145 C325 182 255 118 185 154 C115 190 58 142 0 172 Z"
            fill="#04171a"
            fillOpacity="0.55"
          />
        </Svg>
      </View>

      <View style={styles.brand}>
        <Image
          source={require('./assets/img/versea.jpg')}
          resizeMode="cover"
          style={styles.logo}
        />
        <Text style={[styles.wordmark, { color: crestEdge }]}>Versea</Text>
        <Text style={[styles.tagline, { color: foamHighlight }]}>
          Read · Reflect · Grow
        </Text>
      </View>

      <Animated.View style={[styles.waveStage, waveStyle]}>
        <Svg
          width="100%"
          height={screenHeight + 260}
          viewBox="0 0 400 660"
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="verseaTide" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={foamHighlight} stopOpacity="0.95" />
              <Stop offset="0.08" stopColor={midWater} stopOpacity="0.96" />
              <Stop offset="0.45" stopColor={deepWater} stopOpacity="0.99" />
              <Stop offset="1" stopColor="#041417" stopOpacity="1" />
            </LinearGradient>
          </Defs>

          <Path
            d="M0 86 C54 44 104 148 164 114 C224 80 264 156 322 108 C358 78 380 96 400 84 L400 660 L0 660 Z"
            fill="url(#verseaTide)"
          />

          <Path
            d="M0 86 C54 44 104 148 164 114 C224 80 264 156 322 108 C358 78 380 96 400 84"
            fill="none"
            stroke={crestEdge}
            strokeWidth="5"
            strokeLinecap="round"
            strokeOpacity="0.72"
          />
        </Svg>

        <Svg
          style={StyleSheet.absoluteFillObject}
          width="100%"
          height="170"
          viewBox="0 0 400 170"
          preserveAspectRatio="none"
        >
          {[
            [28, 86, 2.2], [56, 74, 3.1], [82, 106, 2.0], [116, 126, 2.8],
            [148, 118, 1.9], [184, 106, 3.0], [218, 102, 2.1], [254, 134, 2.7],
            [286, 130, 1.8], [318, 112, 3.2], [352, 92, 2.2], [378, 96, 2.5],
          ].map(([cx, cy, r], idx) => (
            <Path
              key={idx}
              d={`M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`}
              fill={crestEdge}
              fillOpacity="0.55"
            />
          ))}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

export default function App() {
  const [splashPrevented, setSplashPrevented] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(null);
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
  const appReady =
    hydrated &&
    (fontsLoaded || fontError) &&
    onboardingCompleted !== null;

  useEffect(() => {
    let alive = true;
    hasCompletedOnboarding().then((completed) => {
      if (alive) setOnboardingCompleted(completed);
    });
    return () => {
      alive = false;
    };
  }, []);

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

    const HOLD_MS = 3000;
    const EXIT_MS = 680;

    const exitTimer = setTimeout(() => setSplashExiting(true), HOLD_MS);
    const doneTimer = setTimeout(() => setSplashVisible(false), HOLD_MS + EXIT_MS + 80);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [appReady, splashPrevented]);

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={themeMode}>
        {appReady && (
          <Shell
            onboardingCompleted={onboardingCompleted}
            onOnboardingComplete={() => setOnboardingCompleted(true)}
          />
        )}
        {splashVisible && <VerseaSplash exiting={splashExiting} />}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  topWash: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  brand: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logo: {
    borderRadius: 22,
    height: 86,
    width: 86,
  },
  wordmark: {
    fontFamily: fonts.heading,
    fontSize: 52,
    letterSpacing: 1.2,
    marginTop: 18,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: fonts.uiMedium,
    fontSize: 15,
    letterSpacing: 0.8,
    marginTop: 8,
    textAlign: 'center',
  },
  waveStage: {
    bottom: -220,
    left: 0,
    position: 'absolute',
    right: 0,
  },
});