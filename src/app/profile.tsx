import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { launchImageLibrary } from '../lib/imagePicker';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Colors } from '../lib/theme';
import { updateProfile, uploadAvatar, getAvatarDisplayUrl } from '../lib/api';
import { normalizeIndonesianPhone } from '../lib/utils';
import { useAuth } from '../lib/auth';
import GradientHeader from '../components/GradientHeader';
import FadeImage from '../components/FadeImage';
import FadeSlideIn from '../components/FadeSlideIn';
import MorphingLoadingButton, { type MorphButtonState } from '../components/MorphingLoadingButton';

export default function ProfileScreen() {
  const { profile, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [btnState, setBtnState] = useState<MorphButtonState>('idle');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const initializedRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const displayName = profile?.fullName || '';

  const normalizedPhonePreview = normalizeIndonesianPhone(phone);
  const isDirty =
    !!profile &&
    (fullName.trim() !== profile.fullName ||
      (normalizedPhonePreview ?? '') !== profile.phone);

  // Isi form sekali dari cached profile; refresh background tanpa spinner
  useEffect(() => {
    if (profile && !initializedRef.current) {
      initializedRef.current = true;
      setFullName(profile.fullName);
      setPhone(profile.phone);
    }
  }, [profile]);

  // Resolve avatarUrl → signed URL saat profile berubah
  useEffect(() => {
    let mounted = true;
    getAvatarDisplayUrl(profile?.avatarUrl ?? null).then((uri) => {
      if (mounted) setAvatarUri(uri);
    });
    return () => {
      mounted = false;
    };
  }, [profile?.avatarUrl]);

  // Refresh profile di background saat screen dibuka
  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const pickAvatar = async () => {
    if (isUploading) return;
    let result;
    try {
      result = await launchImageLibrary({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Gagal membuka galeri.', error: true });
      return;
    }
    if (result.canceled || result.assets.length === 0) return;

    setIsUploading(true);
    setMessage(null);
    try {
      await uploadAvatar(result.assets[0].uri);
      await refreshProfile();
      setMessage({ text: 'Foto profil berhasil diperbarui.', error: false });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Gagal mengunggah foto profil.', error: true });
    } finally {
      setIsUploading(false);
    }
  };

  const save = async () => {
    if (btnState !== 'idle') return;
    const name = fullName.trim();
    const normalized = normalizeIndonesianPhone(phone);

    if (name.length < 2) {
      setMessage({ text: 'Nama lengkap minimal 2 karakter.', error: true });
      return;
    }
    if (!normalized) {
      setMessage({ text: 'Masukkan nomor WhatsApp Indonesia yang valid (08xx / 628xx).', error: true });
      return;
    }

    setBtnState('loading');
    setMessage(null);
    try {
      await updateProfile({ fullName: name, phone: normalized });
      await refreshProfile();
      if (!isMountedRef.current) return;
      setMessage({ text: 'Profil berhasil diperbarui.', error: false });
      setBtnState('success');
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (isMountedRef.current) setBtnState('idle');
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Gagal memperbarui profil.', error: true });
      if (isMountedRef.current) setBtnState('idle');
    }
  };

  return (
    <LinearGradient colors={Colors.bgGradient} style={styles.container}>
      <GradientHeader
        title="Profil"
        subtitle={displayName}
        avatarText={displayName.charAt(0).toUpperCase()}
        avatarUrl={profile?.avatarUrl ?? null}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <FadeSlideIn beginY={14}>
          <View style={styles.avatarWrap}>
          <Pressable onPress={pickAvatar} style={styles.avatarPress}>
            {avatarUri ? (
              <FadeImage uri={avatarUri} style={styles.bigAvatar} />
            ) : (
              <View style={styles.bigAvatar}>
                <Text style={styles.bigAvatarText}>{displayName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              {isUploading ? (
                <ActivityIndicator size={12} color="#fff" />
              ) : (
                <Ionicons name="camera" size={14} color="#fff" />
              )}
            </View>
          </Pressable>
          <Text style={styles.avatarHint}>Ketuk untuk ganti foto profil</Text>
        </View>
        </FadeSlideIn>

        {message ? (
          <View style={[styles.msgBox, message.error ? styles.msgError : styles.msgOk]}>
            <Text style={[styles.msgText, message.error && { color: Colors.primaryRed }]}>
              {message.text}
            </Text>
          </View>
        ) : null}

        <PaperTextInput
          mode="outlined"
          label="Nama Lengkap"
          value={fullName}
          onChangeText={setFullName}
          left={<PaperTextInput.Icon icon="account-outline" />}
          outlineColor={Colors.borderLight}
          activeOutlineColor={Colors.primaryRed}
          style={styles.input}
        />

        <PaperTextInput
          mode="outlined"
          label="Nomor WhatsApp / HP"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          left={<PaperTextInput.Icon icon="phone-outline" />}
          outlineColor={Colors.borderLight}
          activeOutlineColor={Colors.primaryRed}
          style={styles.input}
        />

        <PaperTextInput
          mode="outlined"
          label="Email"
          value={profile?.email ?? ''}
          editable={false}
          left={<PaperTextInput.Icon icon="email-outline" />}
          outlineColor={Colors.borderLight}
          style={[styles.input, styles.inputDisabled]}
        />

        <Text style={styles.note}>
          Email tidak dapat diubah. Masuk dengan email lain untuk memakai akun berbeda.
        </Text>

        <MorphingLoadingButton
          state={btnState}
          idleText="Simpan Perubahan"
          successText="Perubahan tersimpan"
          onPress={save}
          disabled={!isDirty}
          style={{ marginTop: 8 }}
        />

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>Keamanan</Text>

        <Pressable
          style={styles.outlineBtn}
          onPress={() => router.push('/change-password')}
        >
          <Ionicons name="key-outline" size={20} color={Colors.darkNavy} />
          <Text style={styles.outlineBtnText}>Ganti Password</Text>
          <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 20,
    paddingTop: 24,
  },
  avatarWrap: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarPress: {
    width: 96,
    height: 96,
  },
  bigAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.primaryRed,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bigAvatarText: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '700',
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.primaryRed,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  msgBox: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  msgError: {
    backgroundColor: 'rgba(200,30,43,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(200,30,43,0.35)',
  },
  msgOk: {
    backgroundColor: 'rgba(21,128,61,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.35)',
  },
  msgText: {
    fontSize: 13,
  },
  input: {
    backgroundColor: '#fff',
    marginTop: 12,
  },
  inputDisabled: {
    opacity: 0.6,
  },
  note: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.darkNavy,
    marginBottom: 12,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#fff',
  },
  outlineBtnText: {
    flex: 1,
    fontSize: 14,
    color: Colors.darkNavy,
    fontWeight: '600',
  },
});
