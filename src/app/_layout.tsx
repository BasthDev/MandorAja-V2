import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Sentry from '@sentry/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import { AuthProvider, useAuth } from '../lib/auth';
import SplashScreenView from '../components/SplashScreen';
import PopupHost from '../components/Popup';
import { Colors } from '../lib/theme';

const paperTheme = {
  ...MD3LightTheme,
  roundness: 12,
  colors: {
    ...MD3LightTheme.colors,
    primary: Colors.primaryRed,
    onPrimary: '#FFFFFF',
    surface: '#FFFFFF',
    onSurface: Colors.darkNavy,
    outline: Colors.borderLight,
  },
};

SplashScreen.preventAutoHideAsync().catch(() => {});

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    sendDefaultPii: false,
    enableLogs: true,
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
  });
}

function RootNavigator() {
  const { ready } = useAuth();

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return <SplashScreenView />;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: Colors.backgroundLight },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="client/index" />
        <Stack.Screen name="client/project/[id]" />
        <Stack.Screen name="mandor" />
      </Stack>
    </>
  );
}

function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaperProvider theme={paperTheme}>
        <BottomSheetModalProvider>
          <AuthProvider>
            <RootNavigator />
            <PopupHost />
          </AuthProvider>
        </BottomSheetModalProvider>
      </PaperProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
