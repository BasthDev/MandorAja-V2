import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../lib/theme';
import type { PickedPhoto } from '../lib/api';

interface Props {
  visible: boolean;
  /** Sisa slot foto yang masih bisa ditambah (maks total di form) */
  remaining: number;
  onDone: (photos: PickedPhoto[]) => void;
  onClose: () => void;
}

export default function CameraCapture({ visible, remaining, onDone, onClose }: Props) {
  const cameraRef = useRef<CameraView>(null);
  const stripRef = useRef<any>(null);
  const [stripWidth, setStripWidth] = useState(0);
  const [permission, requestPermission] = useCameraPermissions();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [isTaking, setIsTaking] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [flashMode, setFlashMode] = useState<'off' | 'on' | 'auto'>('off');

  const FLASH_ORDER = ['off', 'on', 'auto'] as const;
  const cycleFlash = () =>
    setFlashMode((m) => FLASH_ORDER[(FLASH_ORDER.indexOf(m) + 1) % FLASH_ORDER.length]);

  // PITCH = lebar thumb (64) + gap (8); konten di-center via justifyContent
  // saat muat, dan di-scroll agar thumb terbaru selalu di tengah saat overflow
  // App global portrait — unlock rotasi hanya selama kamera terbuka
  // supaya user bisa miring HP dan UI ikut rotasi natural
  useEffect(() => {
    if (!visible) return;
    ScreenOrientation.unlockAsync();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, [visible]);

  useEffect(() => {
    if (!stripRef.current || stripWidth === 0 || photos.length === 0) return;
    const n = photos.length;
    const contentWidth = 32 + n * 64 + (n - 1) * 8;
    if (contentWidth <= stripWidth) return;
    const lastCenter = 16 + (n - 1) * 72 + 32;
    const x = Math.max(0, Math.min(lastCenter - stripWidth / 2, contentWidth - stripWidth));
    stripRef.current.scrollTo({ x, animated: true });
  }, [photos.length, stripWidth]);

  const close = () => {
    setPhotos([]);
    setIsReady(false);
    onClose();
  };

  const takePhoto = async () => {
    if (isTaking || !isReady || photos.length >= remaining || !cameraRef.current) return;
    setIsTaking(true);
    try {
      // takePictureAsync kadang return kosong/gagal saat dipanggil beruntun —
      // retry sekali sebelum menyerah
      let res = await cameraRef.current.takePictureAsync({ quality: 0.75 });
      if (!res?.uri) {
        res = await cameraRef.current.takePictureAsync({ quality: 0.75 });
      }
      if (res?.uri) {
        setPhotos((prev) => [...prev, { uri: res.uri }].slice(0, remaining));
      } else {
        console.warn('CameraCapture: takePictureAsync returned no photo');
      }
    } catch (e) {
      console.warn('CameraCapture: takePictureAsync failed', e);
    } finally {
      setIsTaking(false);
    }
  };

  if (!visible) return null;

  if (!permission) {
    return (
      <Modal visible transparent={false} animationType="fade" onRequestClose={close}>
        <View style={styles.permissionWrap}>
          <ActivityIndicator size="large" color={Colors.primaryRed} />
        </View>
      </Modal>
    );
  }

  if (!permission.granted) {
    return (
      <Modal visible transparent={false} animationType="fade" onRequestClose={close}>
        <View style={styles.permissionWrap}>
          <Ionicons name="camera-outline" size={48} color={Colors.textSecondary} />
          <Text style={styles.permissionText}>
            Izin kamera diperlukan untuk mengambil foto kondisi proyek.
          </Text>
          <Pressable style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Izinkan Kamera</Text>
          </Pressable>
          <Pressable onPress={close} style={styles.permissionCancel}>
            <Text style={styles.permissionCancelText}>Batal</Text>
          </Pressable>
        </View>
      </Modal>
    );
  }

  const full = photos.length >= remaining;

  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={close}>
      <View style={styles.container}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          flash={flashMode}
          onCameraReady={() => setIsReady(true)}
        />

        <View style={styles.topBar}>
          <Text style={styles.counter}>
            {photos.length}/{remaining} foto
          </Text>
          <View style={styles.topBarSpacer} />
          <Pressable onPress={cycleFlash} style={styles.flashBtn}>
            <Ionicons
              name={flashMode === 'off' ? 'flash-off' : 'flash'}
              size={16}
              color={flashMode === 'off' ? 'rgba(255,255,255,0.7)' : '#FFD60A'}
            />
            <Text style={styles.flashLabel}>{flashMode.toUpperCase()}</Text>
          </Pressable>
        </View>

        {photos.length > 0 ? (
          <ScrollView
            ref={stripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.thumbStrip}
            contentContainerStyle={styles.thumbContent}
            onLayout={(e) => setStripWidth(e.nativeEvent.layout.width)}
          >
            {photos.map((p, i) => (
              <View key={i} style={styles.thumbWrap}>
                <Image source={{ uri: p.uri }} style={styles.thumb} />
                <Pressable
                  style={styles.thumbRemove}
                  onPress={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                >
                  <Ionicons name="close" size={12} color="#fff" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.bottomBar}>
          <View style={styles.bottomSide}>
            <Pressable onPress={close} style={styles.sideBtn}>
              <Text style={styles.cancelText}>Batal</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={takePhoto}
            disabled={isTaking || !isReady || full}
            style={[styles.shutter, (isTaking || !isReady || full) && styles.shutterDisabled]}
          >
            {isTaking ? (
              <ActivityIndicator size="large" color={Colors.backgroundLight} />
            ) : (
              <View style={styles.shutterInner} />
            )}
          </Pressable>
          <View style={[styles.bottomSide, styles.bottomSideEnd]}>
            <Pressable
              onPress={() => {
                const taken = photos;
                close();
                if (taken.length > 0) onDone(taken);
              }}
              disabled={photos.length === 0}
              style={[styles.sideBtn, photos.length === 0 && styles.doneDisabled]}
            >
              <Text style={styles.doneText}>Selesai</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionWrap: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  permissionText: {
    marginTop: 16,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  permissionBtn: {
    marginTop: 20,
    backgroundColor: Colors.primaryRed,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  permissionBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  permissionCancel: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  permissionCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarSpacer: {
    flex: 1,
  },
  flashBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  flashLabel: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  counter: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  thumbStrip: {
    position: 'absolute',
    bottom: 150,
    left: 0,
    right: 0,
    maxHeight: 84,
  },
  thumbContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  thumbWrap: {
    width: 64,
    height: 64,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#fff',
  },
  thumbRemove: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 36,
    paddingTop: 14,
  },
  bottomSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  bottomSideEnd: {
    alignItems: 'flex-end',
  },
  sideBtn: {
    minWidth: 72,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  cancelText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 18,
    fontWeight: '600',
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterDisabled: {
    opacity: 0.5,
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
  },
  doneDisabled: {
    opacity: 0.4,
  },
  doneText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
});
