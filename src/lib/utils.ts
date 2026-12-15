// Indonesia geographic bounding box
export const MIN_LATITUDE = -11.5;
export const MAX_LATITUDE = 6.5;
export const MIN_LONGITUDE = 94.5;
export const MAX_LONGITUDE = 141.5;

export function isWithinIndonesiaBounds(lat: number, lng: number): boolean {
  return (
    lat >= MIN_LATITUDE &&
    lat <= MAX_LATITUDE &&
    lng >= MIN_LONGITUDE &&
    lng <= MAX_LONGITUDE
  );
}

/// Normalizes Indonesian phone numbers to E.164 without '+' (e.g. 62812xxxx)
/// matching SQL constraint: phone ~ '^62[0-9]{8,13}$'
export function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  let normalized: string;
  if (digits.startsWith('0')) {
    normalized = '62' + digits.slice(1);
  } else if (digits.startsWith('62')) {
    normalized = digits;
  } else if (digits.startsWith('8')) {
    normalized = '62' + digits;
  } else {
    return null;
  }

  if (normalized.length < 10 || normalized.length > 15) return null;
  return normalized;
}

/// Maps Supabase/Auth errors to friendly Indonesian messages.
export function friendlyError(error: unknown, fallback?: string): string {
  const raw =
    error instanceof Error ? error.message : String(error ?? '');
  const msg = raw.toLowerCase();

  const fb = fallback ?? 'Terjadi kesalahan. Silakan coba lagi.';

  if (msg.includes('invalid login credentials')) {
    return 'Email atau password salah. Silakan periksa kembali.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email Anda belum diverifikasi. Silakan cek kotak masuk atau folder spam.';
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return 'Email ini sudah terdaftar. Silakan langsung masuk.';
  }
  if (msg.includes('password should be at least')) {
    return 'Password terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat.';
  }
  if (msg.includes('invalid email')) {
    return 'Format email tidak valid.';
  }
  if (msg.includes('token') || msg.includes('otp') || msg.includes('expired')) {
    return 'Kode OTP salah atau sudah kedaluwarsa. Silakan kirim ulang kode.';
  }
  if (msg.includes('duplicate key') || msg.includes('unique')) {
    return 'Data sudah terdaftar sebelumnya.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'Anda tidak memiliki izin untuk melakukan tindakan ini.';
  }
  if (
    msg.includes('socketexception') ||
    msg.includes('failed host lookup') ||
    msg.includes('network')
  ) {
    return 'Tidak ada koneksi internet. Periksa jaringan Anda.';
  }
  if (msg.includes('timeout')) {
    return 'Koneksi melambat. Silakan coba lagi.';
  }

  return fb;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Map<string, number>();
  for (let i = 0; i < chars.length; i++) lookup.set(chars[i], i);

  const clean = base64.replace(/=+$/, '');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    const val = lookup.get(ch);
    if (val === undefined) continue;
    buffer = (buffer << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(bytes).buffer;
}
