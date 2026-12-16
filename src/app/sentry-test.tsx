import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import * as Sentry from '@sentry/react-native';

export default function SentryTestScreen() {
  useEffect(() => {
    Sentry.captureException(new Error(`Sentry test error ${Date.now()}`));
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Sentry test error sent</Text>
    </View>
  );
}
