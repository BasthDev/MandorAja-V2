import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../lib/theme';
import { getAvatarDisplayUrl } from '../lib/api';
import FadeSlideIn from './FadeSlideIn';
import FadeImage from './FadeImage';

interface Props {
  title: string;
  subtitle: string;
  avatarText?: string;
  avatarUrl?: string | null;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

export default function GradientHeader({
  title,
  subtitle,
  avatarText,
  avatarUrl,
  leading,
  trailing,
}: Props) {
  const insets = useSafeAreaInsets();
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getAvatarDisplayUrl(avatarUrl ?? null).then((uri) => {
      if (mounted) setPhotoUri(uri);
    });
    return () => {
      mounted = false;
    };
  }, [avatarUrl]);

  return (
    <View style={styles.clip}>
      <LinearGradient
        colors={[Colors.primaryRed, Colors.primaryRedDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <Image
          source={require('../../assets/bg.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          tintColor="rgba(255,255,255,0.18)"
        />
        <View style={[styles.content, { paddingTop: insets.top + 16 }]}>
          <FadeSlideIn beginY={-8} duration={400}>
            <View style={styles.row}>
              {leading ? (
                <>
                  {leading}
                  <View style={{ width: 12 }} />
                </>
              ) : avatarText ? (
                <>
                  <Pressable onPress={() => router.push('/profile')}>
                    {photoUri ? (
                      <FadeImage
                        uri={photoUri}
                        style={styles.avatar}
                      />
                    ) : (
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{avatarText}</Text>
                      </View>
                    )}
                  </Pressable>
                  <View style={{ width: 12 }} />
                </>
              ) : null}
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle}>{subtitle}</Text>
              </View>
              {trailing}
            </View>
          </FadeSlideIn>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  gradient: {
    width: '100%',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    marginTop: 4,
  },
});
