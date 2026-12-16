import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../lib/theme';
import { normalizeIndonesianPhone } from '../lib/utils';
import {
  getCurrentUserRole,
  resendEmailOtp,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  verifyEmailOtp,
} from '../lib/api';
import OtpPinInput from '../components/OtpPinInput';
import { TextInput as PaperTextInput } from 'react-native-paper';
import PressableButton from '../components/PressableButton';
import FadeSlideIn from '../components/FadeSlideIn';

export default function AuthScreen() {
  const [isRegister, setIsRegister] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const startCooldown = (seconds = 60) => {
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    setResendCooldown(seconds);
    cooldownRef.current = setInterval(() => {
      setResendCooldown((c) => {
        if (c <= 1 && cooldownRef.current) {
          clearInterval(cooldownRef.current);
          cooldownRef.current = null;
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const showError = (msg: string) => setError(msg);

  const navigateByRole = async () => {
    const r = await getCurrentUserRole();
    if (r === 'client') {
      router.replace('/client');
    } else if (r === 'mandor') {
      router.replace('/mandor');
    } else {
      await signOut();
      showError('Akun tidak memiliki akses atau belum aktif.');
    }
  };

  const submit = async () => {
    if (isLoading) return;
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      showError('Masukkan email yang valid');
      return;
    }
    if (password.length < 6) {
      showError('Password minimal 6 karakter');
      return;
    }

    if (isRegister) {
      if (password !== confirmPassword) {
        showError('Konfirmasi password tidak sama');
        return;
      }
      const normalizedPhone = normalizeIndonesianPhone(phone);
      if (name.trim().length < 2) {
        showError('Nama lengkap minimal 2 karakter');
        return;
      }
      if (!normalizedPhone) {
        showError('Masukkan nomor WhatsApp Indonesia yang valid (08xx / 628xx)');
        return;
      }

      setIsLoading(true);
      try {
        await signUpWithEmail({
          email: trimmedEmail,
          password,
          fullName: name.trim(),
          normalizedPhone,
        });
        setName('');
        setPhone('');
        setPassword('');
        setConfirmPassword('');
        setOtpCode('');
        setPendingEmail(trimmedEmail);
        setIsRegister(false);
        setIsVerifyingOtp(true);
        startCooldown(60);
      } catch (e) {
        showError(e instanceof Error ? e.message : 'Pendaftaran gagal');
      } finally {
        setIsLoading(false);
      }
    } else {
      setIsLoading(true);
      try {
        await signInWithEmail(trimmedEmail, password);
        await navigateByRole();
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Login gagal';
        if (msg.toLowerCase().includes('belum diverifikasi')) {
          setPendingEmail(trimmedEmail);
          setIsVerifyingOtp(true);
          try {
            await resendEmailOtp(trimmedEmail);
          } catch {
            // resend gagal — user tetap bisa coba lagi
          }
          startCooldown(60);
        } else {
          showError(msg);
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  const verifyOtp = async (code?: string) => {
    if (isLoading || !pendingEmail) return;
    const token = (code ?? otpCode).trim();
    if (token.length !== 6) {
      showError('Masukkan 6 digit kode OTP dari email Anda.');
      return;
    }

    setIsLoading(true);
    try {
      await verifyEmailOtp(pendingEmail, token);
      await navigateByRole();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Kode OTP salah atau kedaluwarsa.');
    } finally {
      setIsLoading(false);
    }
  };

  const resendOtp = async () => {
    if (isLoading || resendCooldown > 0 || !pendingEmail) return;
    setIsLoading(true);
    try {
      await resendEmailOtp(pendingEmail);
      startCooldown(60);
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Gagal mengirim ulang kode OTP.');
      startCooldown(60);
    } finally {
      setIsLoading(false);
    }
  };

  const title = isVerifyingOtp
    ? 'Verifikasi Email'
    : isRegister
      ? 'Daftar Akun MandorAja'
      : 'Masuk ke MandorAja';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <FadeSlideIn beginY={-24}>
            <View style={styles.header}>
              <Image
                source={require('../../assets/logo.jpg')}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={styles.title}>{title}</Text>
            </View>
          </FadeSlideIn>

          <View style={styles.form}>
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {isVerifyingOtp ? (
              <>
                <Text style={styles.hint}>
                  Masukkan 6 digit kode OTP yang dikirim ke {pendingEmail}
                </Text>
                <OtpPinInput
                  onChange={(c) => {
                    setOtpCode(c);
                    setError(null);
                  }}
                  onComplete={(c) => {
                    setOtpCode(c);
                    verifyOtp(c);
                  }}
                />
                <PressableButton
                  onPress={() => verifyOtp()}
                  disabled={isLoading}
                  style={{ marginTop: 16 }}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.btnText}>Verifikasi</Text>
                  )}
                </PressableButton>
                <Pressable
                  onPress={resendOtp}
                  disabled={isLoading || resendCooldown > 0}
                  style={styles.linkBtn}
                >
                  <Text style={[styles.linkText, (isLoading || resendCooldown > 0) && styles.linkDisabled]}>
                    {resendCooldown > 0
                      ? `Kirim ulang kode dalam ${resendCooldown}s`
                      : 'Kirim Ulang Kode OTP'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setIsVerifyingOtp(false);
                    setOtpCode('');
                    setError(null);
                  }}
                  disabled={isLoading}
                  style={styles.linkBtn}
                >
                  <Text style={styles.linkText}>Kembali ke Halaman Masuk</Text>
                </Pressable>
              </>
            ) : (
              <>
                {isRegister ? (
                  <>
                    <InputField
                      label="Nama Lengkap"
                      icon="account-outline"
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                    />
                    <InputField
                      label="Nomor WhatsApp / HP"
                      icon="phone-outline"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="0812xxxxxxxx"
                    />
                  </>
                ) : null}

                <InputField
                  label="Email"
                  icon="email-outline"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <InputField
                  label="Password"
                  icon="lock-outline"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />
                {isRegister ? (
                  <InputField
                    label="Konfirmasi Password"
                    icon="lock-outline"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                  />
                ) : null}

                <PressableButton onPress={submit} disabled={isLoading} style={{ marginTop: 8 }}>
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.btnText}>{isRegister ? 'Daftar' : 'Masuk'}</Text>
                  )}
                </PressableButton>

                <Pressable
                  onPress={() => {
                    setIsRegister(!isRegister);
                    setConfirmPassword('');
                    setError(null);
                  }}
                  disabled={isLoading}
                  style={styles.linkBtn}
                >
                  <Text style={styles.linkText}>
                    {isRegister
                      ? 'Sudah punya akun? Masuk'
                      : 'Belum punya akun? Daftar sekarang'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InputField({
  label,
  icon,
  secureTextEntry,
  ...props
}: {
  label: string;
  icon: string;
} & React.ComponentProps<typeof PaperTextInput>) {
  const [hidden, setHidden] = React.useState(true);

  return (
    <PaperTextInput
      mode="outlined"
      label={label}
      left={<PaperTextInput.Icon icon={icon} />}
      right={
        secureTextEntry ? (
          <PaperTextInput.Icon
            icon={hidden ? 'eye-off-outline' : 'eye-outline'}
            onPress={() => setHidden((h) => !h)}
          />
        ) : undefined
      }
      secureTextEntry={secureTextEntry ? hidden : undefined}
      outlineColor={Colors.borderLight}
      activeOutlineColor={Colors.primaryRed}
      style={styles.paperInput}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#fff',
  },
  flex: {
    flex: 1,
  },
  scroll: {
    padding: 24,
    paddingTop: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 200,
    height: 200,
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.darkNavy,
    textAlign: 'center',
  },
  form: {
    gap: 12,
  },
  errorBox: {
    backgroundColor: 'rgba(200,30,43,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(200,30,43,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: Colors.primaryRed,
    fontSize: 13,
  },
  hint: {
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: 13,
    marginBottom: 4,
  },
  paperInput: {
    backgroundColor: '#fff',
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  linkBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  linkText: {
    color: Colors.primaryRed,
    fontSize: 14,
    fontWeight: '600',
  },
  linkDisabled: {
    color: Colors.textSecondary,
  },
});
