import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Colors } from '../lib/theme';
import { changePassword } from '../lib/api';
import { useAuth } from '../lib/auth';
import GradientHeader from '../components/GradientHeader';
import FadeSlideIn from '../components/FadeSlideIn';
import MorphingLoadingButton, { type MorphButtonState } from '../components/MorphingLoadingButton';

export default function ChangePasswordScreen() {
  const { profile } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [btnState, setBtnState] = useState<MorphButtonState>('idle');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const changePw = async () => {
    if (btnState !== 'idle' || !profile?.email) return;

    if (oldPassword.length === 0) {
      setMessage({ text: 'Masukkan password lama Anda.', error: true });
      return;
    }
    if (newPassword.length < 6) {
      setMessage({ text: 'Password baru minimal 6 karakter.', error: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ text: 'Konfirmasi password baru tidak sama.', error: true });
      return;
    }
    if (newPassword === oldPassword) {
      setMessage({ text: 'Password baru harus berbeda dari password lama.', error: true });
      return;
    }

    setBtnState('loading');
    setMessage(null);
    try {
      await changePassword({
        email: profile.email,
        oldPassword,
        newPassword,
      });
      if (!isMountedRef.current) return;
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage({ text: 'Password berhasil diperbarui.', error: false });
      setBtnState('success');
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (isMountedRef.current) setBtnState('idle');
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Gagal mengganti password.', error: true });
      if (isMountedRef.current) setBtnState('idle');
    }
  };

  return (
    <LinearGradient colors={Colors.bgGradient} style={styles.container}>
      <GradientHeader
        title="Ganti Password"
        subtitle="Verifikasi password lama Anda"
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <FadeSlideIn beginY={14}>
        {message ? (
          <View style={[styles.msgBox, message.error ? styles.msgError : styles.msgOk]}>
            <Text style={[styles.msgText, message.error && { color: Colors.primaryRed }]}>
              {message.text}
            </Text>
          </View>
        ) : null}

        <PwInput label="Password Lama" value={oldPassword} onChangeText={setOldPassword} />
        <PwInput label="Password Baru" value={newPassword} onChangeText={setNewPassword} />
        <PwInput
          label="Konfirmasi Password Baru"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />

        <MorphingLoadingButton
          state={btnState}
          idleText="Simpan Password"
          successText="Password tersimpan"
          onPress={changePw}
          style={{ marginTop: 50 }}
        />
        </FadeSlideIn>
      </ScrollView>
    </LinearGradient>
  );
}

function PwInput({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
}) {
  const [hidden, setHidden] = useState(true);
  return (
    <PaperTextInput
      mode="outlined"
      label={label}
      value={value}
      onChangeText={onChangeText}
      secureTextEntry={hidden}
      left={<PaperTextInput.Icon icon="lock-outline" />}
      right={
        <PaperTextInput.Icon
          icon={hidden ? 'eye-off-outline' : 'eye-outline'}
          onPress={() => setHidden((h) => !h)}
        />
      }
      outlineColor={Colors.borderLight}
      activeOutlineColor={Colors.primaryRed}
      style={styles.input}
    />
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
});
