import './global.css';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  Newsreader_600SemiBold,
} from '@expo-google-fonts/newsreader';
import { useFonts } from 'expo-font';
import { Uniwind } from 'uniwind';
import { ThemeProvider, fonts, useTheme } from './src/beui';
import RootNavigator from './src/navigation/RootNavigator';
import GlobalDialogHost from './src/components/GlobalDialogHost';
import { hasCompletedOnboarding } from './src/services/onboarding';
import { useSettings, useSettingsHydrated } from './src/store/settings';
import { useReducedMotionPreference } from './src/hooks/use-reduced-motion';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function Shell({ onboardingComplete, onOnboardingComplete }) {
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
        hasCompletedOnboarding={onboardingComplete}
        onOnboardingComplete={onOnboardingComplete}
      />
      <GlobalDialogHost />
    </NavigationContainer>
  );
}

const BUBBLES = [
  [28, 40, 2.2], [56, 30, 3.1], [82, 62, 2.0], [116, 78, 2.8], [148, 54, 1.9],
  [184, 66, 3.0], [218, 48, 2.1], [254, 86, 2.7], [286, 70, 1.8], [318, 60, 3.2],
  [352, 44, 2.2], [378, 56, 2.5], [70, 96, 2.4], [200, 100, 2.2], [300, 104, 2.6],
];

// The splash is one tall curtain: a theme-colored sky with the wordmark in the middle, and a sea
// band along the bottom whose lower edge is a line of foam. On exit the whole curtain
// slides up, so the foam edge sweeps up the screen and uncovers the app behind it.
// Nothing fades; the splash only moves.
function VerseaSplash({ ready, exiting }) {
  const { height: H } = useWindowDimensions();
  const reduced = useReducedMotionPreference();
  const t = useTheme();
  const sea = {
    bg: t.accent,
    hillDark: t.bg,
    hillMid: t.accentSoft,
    text: t.onAccent,
    foamLight: t.onAccent,
    foamMid: t.accentSoft,
    crest: t.onAccent,
    deep: t.bg,
  };

  const bandTop = H * 0.74;
  const bandHeight = H * 0.26 + 160;
  const curtainHeight = bandTop + bandHeight;
  const exitDistance = bandTop + bandHeight * 0.92 + 24;

  const enter = useSharedValue(0);
  const exit = useSharedValue(0);
  const bobBack = useSharedValue(-7);
  const bobFront = useSharedValue(6);

  useEffect(() => {
    if (!ready) return;
    enter.value = withTiming(1, {
      duration: reduced ? 0 : 900,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
    if (reduced) return;
    bobBack.value = withRepeat(withTiming(7, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true);
    bobFront.value = withRepeat(withTiming(-6, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [ready, reduced, enter, bobBack, bobFront]);

  useEffect(() => {
    if (!exiting) return;
    exit.value = withTiming(1, {
      duration: reduced ? 0 : 1100,
      easing: Easing.bezier(0.45, 0, 0.2, 1),
    });
  }, [exiting, reduced, exit]);

  const curtainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -exitDistance * exit.value }],
  }));
  const bandStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - enter.value) * 70 }],
  }));
  const backStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bobBack.value }] }));
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bobFront.value }] }));

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      style={[styles.curtain, { height: curtainHeight }, curtainStyle]}
    >
      <StatusBar style={t.mode === 'dark' ? 'dark' : 'light'} />
      <View
        style={[
          styles.sky,
          {
            backgroundColor: sea.bg,
            height: bandTop + bandHeight * 0.5,
          },
        ]}
      />

      <View style={styles.hills} pointerEvents="none">
        <Svg width="100%" height="240" viewBox="0 0 400 240" preserveAspectRatio="none">
          <Path
            d="M0 0 L400 0 L400 150 C330 188 255 122 185 158 C115 194 58 146 0 176 Z"
            fill={sea.hillMid}
            fillOpacity="0.55"
          />
          <Path
            d="M0 0 L400 0 L400 96 C320 132 250 74 180 108 C110 142 56 96 0 124 Z"
            fill={sea.hillDark}
            fillOpacity="0.5"
          />
        </Svg>
      </View>

      {/* The wordmark sits in the exact centre of the screen from the first frame. */}
      <View style={[styles.brand, { height: H }]} pointerEvents="none">
        <View>
          <View style={styles.logoSlot}>
            <Image source={require('./assets/img/versea.jpg')} resizeMode="cover" style={styles.logo} />
          </View>
          <Text
            style={[styles.wordmark, { color: sea.text }]}
            allowFontScaling={false}
          >
            Versea
          </Text>
          <View style={styles.taglineSlot}>
            <Text
              style={[styles.tagline, { color: sea.text }]}
              numberOfLines={1}
              allowFontScaling={false}
            >
              Read {'\u00B7'} Reflect {'\u00B7'} Grow
            </Text>
          </View>
        </View>
      </View>

      <Animated.View style={[styles.band, { top: bandTop, height: bandHeight }, bandStyle]} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, backStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="none">
            <Path
              d="M0 40 C50 8 100 62 160 38 C220 14 260 70 320 40 C355 22 380 34 400 28 L400 140 L0 140 Z"
              fill={sea.foamLight}
              fillOpacity="0.92"
            />
            <Path
              d="M0 58 C60 30 110 82 170 58 C230 36 270 88 330 58 C362 44 384 54 400 50 L400 140 L0 140 Z"
              fill={sea.foamMid}
            />
            <Path
              d="M0 40 C50 8 100 62 160 38 C220 14 260 70 320 40 C355 22 380 34 400 28"
              fill="none"
              stroke={sea.crest}
              strokeWidth="3"
              strokeOpacity="0.75"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, frontStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="none">
            <Path
              d="M0 84 C70 62 120 104 190 86 C250 70 290 110 350 84 C376 72 390 78 400 76 L400 332 C340 354 300 318 240 338 C180 358 140 322 80 342 C40 352 20 340 0 334 Z"
              fill={sea.deep}
            />
            <Path
              d="M0 334 C20 340 40 352 80 342 C140 322 180 358 240 338 C300 318 340 354 400 332"
              fill="none"
              stroke={sea.foamMid}
              strokeWidth="9"
              strokeLinecap="round"
            />
            <Path
              d="M0 326 C20 332 40 344 80 334 C140 314 180 350 240 330 C300 310 340 346 400 324"
              fill="none"
              stroke={sea.foamLight}
              strokeWidth="3.5"
              strokeOpacity="0.9"
              strokeLinecap="round"
            />
            {BUBBLES.map(([cx, cy, r], index) => (
              <Circle key={index} cx={cx} cy={cy} r={r} fill={sea.crest} fillOpacity="0.6" />
            ))}
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export default function App() {
  const [splashPrevented, setSplashPrevented] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(null);
  const hydrated = useSettingsHydrated();
  const themeMode = useSettings((s) => s.themeMode);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_600SemiBold,
  });
  const appReady =
    hydrated && (fontsLoaded || fontError) && onboardingComplete !== null;

  useEffect(() => {
    let alive = true;
    hasCompletedOnboarding()
      .then((complete) => {
        if (alive) setOnboardingComplete(complete);
      })
      .catch((error) => {
        console.warn('Could not check onboarding status.', error);
        if (alive) setOnboardingComplete(false);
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
    const EXIT_MS = 1100;

    const exitTimer = setTimeout(() => setSplashExiting(true), HOLD_MS);
    const doneTimer = setTimeout(() => setSplashVisible(false), HOLD_MS + EXIT_MS + 80);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [appReady, splashPrevented]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider mode={themeMode}>
          {appReady && onboardingComplete !== null && (
            <Shell
              onboardingComplete={onboardingComplete}
              onOnboardingComplete={() => setOnboardingComplete(true)}
            />
          )}
          {splashVisible && <VerseaSplash ready={!!appReady} exiting={splashExiting} />}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  curtain: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sky: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  hills: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  brand: {
    alignItems: 'center',
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  logoSlot: {
    alignItems: 'center',
    bottom: '100%',
    left: 0,
    paddingBottom: 20,
    position: 'absolute',
    right: 0,
  },
  logo: {
    borderRadius: 20,
    height: 72,
    width: 72,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 60,
    includeFontPadding: false,
    letterSpacing: -1,
    lineHeight: 72,
    textAlign: 'center',
  },
  taglineSlot: {
    alignItems: 'center',
    left: -24,
    paddingTop: 6,
    position: 'absolute',
    right: -24,
    top: '100%',
  },
  tagline: {
    fontFamily: fonts.uiMedium,
    fontSize: 15,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  band: {
    left: 0,
    position: 'absolute',
    right: 0,
  },
});