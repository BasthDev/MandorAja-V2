import React, { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import { launchImageLibrary } from '../lib/imagePicker';
import { Ionicons } from '@expo/vector-icons';
import { Menu, TextInput as PaperTextInput } from 'react-native-paper';
import { Colors } from '../lib/theme';
import { createProjectRequest, type PickedPhoto } from '../lib/api';
import MapLocationPicker, { type PickedLocation } from './MapLocationPicker';
import CameraCapture from './CameraCapture';
import OptionPickerDialog from './OptionPickerDialog';
import MorphingLoadingButton, { type MorphButtonState } from './MorphingLoadingButton';

const CATEGORIES = [
  'Renovasi',
  'Bangun Baru',
  'Atap & Plafon',
  'Cat & Finishing',
  'Listrik & Air',
];

const DEFAULT_LOC = { latitude: -6.2088, longitude: 106.8456 }; // Jakarta

interface Props {
  onSuccess?: () => void;
}

const CreateProjectSheet = forwardRef<BottomSheetModal, Props>(
  ({ onSuccess }, ref) => {
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('');
    const [desc, setDesc] = useState('');
    const [address, setAddress] = useState('');
    const [loc, setLoc] = useState<PickedLocation>(DEFAULT_LOC);
    const [hasPickedLocation, setHasPickedLocation] = useState(false);
    const [photos, setPhotos] = useState<PickedPhoto[]>([]);
    const [btnState, setBtnState] = useState<MorphButtonState>('idle');
    const [inlineError, setInlineError] = useState<string | null>(null);
    const [showMap, setShowMap] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [photoDialogVisible, setPhotoDialogVisible] = useState(false);
    const [showCamera, setShowCamera] = useState(false);
    const isMountedRef = useRef(true);

    useEffect(() => {
      return () => {
        isMountedRef.current = false;
      };
    }, []);

    const snapPoints = React.useMemo(() => ['92%'], []);

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
      ),
      [],
    );

    const resetForm = () => {
      setTitle('');
      setCategory('');
      setDesc('');
      setAddress('');
      setLoc(DEFAULT_LOC);
      setHasPickedLocation(false);
      setPhotos([]);
      setInlineError(null);
      setMenuVisible(false);
    };

    const appendPhotos = (assets: { uri: string }[]) => {
      if (assets.length === 0) return;
      setPhotos((prev) => [
        ...prev,
        ...assets.slice(0, 5 - prev.length).map((a) => ({ uri: a.uri })),
      ]);
      setInlineError(null);
    };

    const pickFromCamera = () => {
      setShowCamera(true);
    };

    const pickFromGallery = async () => {
      try {
        const result = await launchImageLibrary({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 0.75,
          selectionLimit: 5 - photos.length,
        });
        if (!result.canceled) appendPhotos(result.assets);
      } catch (e) {
        setInlineError(e instanceof Error ? e.message : 'Gagal membuka galeri.');
      }
    };

    const openPhotoMenu = () => {
      if (photos.length >= 5) {
        setInlineError('Maksimal 5 foto kondisi awal.');
        return;
      }
      setPhotoDialogVisible(true);
    };

    const submit = async () => {
      if (btnState !== 'idle') return;
      const t = title.trim();
      const d = desc.trim();
      const a = address.trim();

      if (t.length < 3) return setInlineError('Judul proyek minimal 3 karakter.');
      if (!category) return setInlineError('Pilih kategori pekerjaan.');
      if (d.length < 5) return setInlineError('Deskripsi minimal 5 karakter.');
      if (a.length < 5) return setInlineError('Alamat lengkap minimal 5 karakter.');
      if (!hasPickedLocation) return setInlineError('Pilih lokasi proyek di peta terlebih dahulu.');
      if (photos.length === 0) return setInlineError('Minimal 1 foto kondisi awal wajib diunggah.');

      setBtnState('loading');
      setInlineError(null);
      try {
        await createProjectRequest({
          title: t,
          category,
          description: d,
          address: a,
          latitude: loc.latitude,
          longitude: loc.longitude,
          photos,
        });
        if (!isMountedRef.current) return;
        setBtnState('success');
        await new Promise((resolve) => setTimeout(resolve, 650));
        if (!isMountedRef.current) return;
        resetForm();
        onSuccess?.();
        (ref as React.RefObject<BottomSheetModal>)?.current?.dismiss();
        setBtnState('idle');
      } catch (e) {
        setInlineError(e instanceof Error ? e.message : 'Gagal mengajukan survei.');
        if (isMountedRef.current) setBtnState('idle');
      }
    };

    return (
      <>
        <BottomSheetModal
          ref={ref}
          snapPoints={snapPoints}
          backdropComponent={renderBackdrop}
          backgroundStyle={styles.sheetBackground}
          keyboardBehavior="interactive"
          keyboardBlurBehavior="restore"
          android_keyboardInputMode="adjustResize"
        >
          <BottomSheetScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title}>Ajukan Survei Baru</Text>
            <Text style={styles.subtitle}>
              Lengkapi detail pekerjaan dan tentukan titik lokasi proyek Anda di peta.
            </Text>

            {inlineError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{inlineError}</Text>
              </View>
            ) : null}

            <PaperTextInput
              mode="outlined"
              label="Judul Proyek (mis. Renovasi Dapur)"
              value={title}
              onChangeText={setTitle}
              style={styles.input}
              outlineColor={Colors.borderLight}
              activeOutlineColor={Colors.primaryRed}
            />

            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <Pressable
                  onPress={() => setMenuVisible(true)}
                  style={[styles.input, styles.dropdownAnchor]}
                >
                  <View style={styles.dropdownInner}>
                    <Text
                      style={[
                        styles.dropdownText,
                        !category && styles.dropdownPlaceholder,
                      ]}
                    >
                      {category || 'Pilih Kategori'}
                    </Text>
                    <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
                  </View>
                </Pressable>
              }
              anchorPosition="bottom"
            >
              {CATEGORIES.map((c) => (
                <Menu.Item
                  key={c}
                  title={c}
                  onPress={() => {
                    setCategory(c);
                    setMenuVisible(false);
                  }}
                />
              ))}
            </Menu>

            <PaperTextInput
              mode="outlined"
              label="Deskripsi Pekerjaan"
              value={desc}
              onChangeText={setDesc}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.multiline]}
              outlineColor={Colors.borderLight}
              activeOutlineColor={Colors.primaryRed}
            />

            <PaperTextInput
              mode="outlined"
              label="Alamat Lengkap & Patokan"
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={2}
              style={[styles.input, styles.multiline]}
              outlineColor={Colors.borderLight}
              activeOutlineColor={Colors.primaryRed}
            />

            <Pressable style={styles.outlineBtn} onPress={() => setShowMap(true)}>
              <Ionicons
                name={hasPickedLocation ? 'checkmark-circle' : 'map-outline'}
                size={20}
                color={hasPickedLocation ? Colors.primaryRed : Colors.darkNavy}
              />
              <Text style={styles.outlineBtnText} numberOfLines={1}>
                {hasPickedLocation
                  ? `Lokasi Dipilih (${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)})`
                  : 'Pilih Lokasi di Peta *'}
              </Text>
            </Pressable>

            <Pressable style={styles.outlineBtn} onPress={openPhotoMenu}>
              <Ionicons name="image-outline" size={20} color={Colors.darkNavy} />
              <Text style={styles.outlineBtnText}>
                Tambah Foto Kondisi ({photos.length}/5) *
              </Text>
            </Pressable>

            {photos.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photoRow}
              >
                {photos.map((p, i) => (
                  <View key={i} style={styles.photoWrap}>
                    <Image source={{ uri: p.uri }} style={styles.photo} />
                    <Pressable
                      style={styles.photoRemove}
                      onPress={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                    >
                      <Ionicons name="close" size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            <MorphingLoadingButton
              state={btnState}
              idleText="Kirim Permintaan Survei"
              successText="Permintaan terkirim"
              onPress={submit}
              style={{ marginTop: 8 }}
            />
          </BottomSheetScrollView>
        </BottomSheetModal>

        <MapLocationPicker
          visible={showMap}
          initialLatitude={loc.latitude}
          initialLongitude={loc.longitude}
          onClose={() => setShowMap(false)}
          onConfirm={(picked) => {
            setLoc(picked);
            setHasPickedLocation(true);
          }}
        />

        <CameraCapture
          visible={showCamera}
          remaining={5 - photos.length}
          onClose={() => setShowCamera(false)}
          onDone={(taken) => appendPhotos(taken)}
        />

        <OptionPickerDialog
          visible={photoDialogVisible}
          title="Tambah Foto Kondisi"
          message="Silahkan pilih foto untuk menambahkan foto kondisi:"
          onClose={() => setPhotoDialogVisible(false)}
          options={[
            { label: 'Kamera', icon: 'camera', onPress: pickFromCamera },
            { label: 'Galeri', icon: 'images', onPress: () => void pickFromGallery() },
          ]}
        />
      </>
    );
  },
);

CreateProjectSheet.displayName = 'CreateProjectSheet';
export default CreateProjectSheet;

const styles = StyleSheet.create({
  sheetBackground: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#fff',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.darkNavy,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 8,
  },
  errorBox: {
    marginTop: 8,
    marginBottom: 4,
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
  input: {
    backgroundColor: '#fff',
    marginTop: 12,
  },
  multiline: {
    minHeight: 90,
  },
  dropdownAnchor: {
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 12,
    height: 56,
  },
  dropdownInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  dropdownText: {
    fontSize: 15,
    color: Colors.darkNavy,
  },
  dropdownPlaceholder: {
    color: Colors.textSecondary,
  },
  outlineBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  photoRow: {
    gap: 8,
    paddingVertical: 10,
  },
  photoWrap: {
    width: 76,
    height: 76,
  },
  photo: {
    width: 76,
    height: 76,
    borderRadius: 10,
  },
  photoRemove: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
