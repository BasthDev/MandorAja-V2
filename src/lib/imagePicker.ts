import * as ImagePicker from 'expo-image-picker';

/**
 * expo-image-picker delivers the picker result to a single pending native
 * promise. If a second launch overlaps a stale/pending one (e.g. a Modal was
 * still dismissing, or the previous call never resolved), the result can be
 * delivered to the wrong caller — the photo ends up in another screen's state.
 * This lock guarantees at most one picker session is in flight app-wide.
 */
let activePicker: 'library' | 'camera' | null = null;

// Pengaman: kalau promise native tidak pernah resolve (bug lama), lock
// dilepas otomatis supaya picker tidak macet permanen sampai app restart.
const LOCK_TIMEOUT_MS = 120_000;

async function withPickerLock<T>(
  kind: 'library' | 'camera',
  fn: () => Promise<T>,
): Promise<T> {
  if (activePicker) {
    throw new Error(
      kind === 'camera'
        ? 'Kamera masih digunakan. Tunggu sebentar lalu coba lagi.'
        : 'Pemilih galeri masih terbuka. Tunggu sebentar lalu coba lagi.',
    );
  }
  activePicker = kind;
  const timer = setTimeout(() => {
    if (activePicker === kind) activePicker = null;
  }, LOCK_TIMEOUT_MS);
  try {
    return await fn();
  } finally {
    clearTimeout(timer);
    if (activePicker === kind) activePicker = null;
  }
}

export function launchImageLibrary(
  options?: Parameters<typeof ImagePicker.launchImageLibraryAsync>[0],
) {
  return withPickerLock('library', () => ImagePicker.launchImageLibraryAsync(options));
}

export function launchCamera(
  options?: Parameters<typeof ImagePicker.launchCameraAsync>[0],
) {
  return withPickerLock('camera', () => ImagePicker.launchCameraAsync(options));
}
