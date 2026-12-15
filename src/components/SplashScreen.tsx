import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/// In-app splash: white bg, logo center (sedikit ke atas), branding 15% dari bawah.
/// Native splash (expo-splash-screen) menampilkan logo yang sama — transisi seamless.
export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={[styles.logoWrap, { top: '40%' }]}>
        <Image
          source={require('../../assets/logo.jpg')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
      <View style={[styles.brandingWrap, { bottom: '15%' }]}>
        <Image
          source={require('../../assets/branding.png')}
          style={styles.branding}
          resizeMode="contain"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  logoWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    transform: [{ translateY: -100 }],
  },
  logo: {
    width: 200,
    height: 200,
  },
  brandingWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  branding: {
    width: 220,
    height: 60,
  },
});
