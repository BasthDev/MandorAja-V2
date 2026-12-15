import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../lib/theme';
import { isWithinIndonesiaBounds } from '../lib/utils';
import PressableButton from './PressableButton';

export interface PickedLocation {
  latitude: number;
  longitude: number;
}

interface Props {
  visible: boolean;
  initialLatitude: number;
  initialLongitude: number;
  onClose: () => void;
  onConfirm: (loc: PickedLocation) => void;
}

export default function MapLocationPicker({
  visible,
  initialLatitude,
  initialLongitude,
  onClose,
  onConfirm,
}: Props) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [center, setCenter] = useState<PickedLocation>({
    latitude: initialLatitude,
    longitude: initialLongitude,
  });
  const [isSettling, setIsSettling] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleRegionChange = useCallback(
    (region: Region) => {
      setCenter({ latitude: region.latitude, longitude: region.longitude });
      setIsSettling(true);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => setIsSettling(false), 2000);
    },
    [],
  );

  const goToMyLocation = async () => {
    if (isLocating) return;
    setIsLocating(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        status = (await Location.getForegroundPermissionsAsync()).status;
      }
      if (status !== 'granted') {
        onClose();
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const loc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      if (!isWithinIndonesiaBounds(loc.latitude, loc.longitude)) return;
      mapRef.current?.animateToRegion(
        {
          ...loc,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        600,
      );
      setCenter(loc);
      setIsSettling(false);
    } catch {
      // ignore
    } finally {
      setIsLocating(false);
    }
  };

  const confirm = () => {
    if (!isWithinIndonesiaBounds(center.latitude, center.longitude)) return;
    onConfirm(center);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() =>
        setCenter({ latitude: initialLatitude, longitude: initialLongitude })
      }
    >
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} style={styles.headerBtn}>
            <Ionicons name="chevron-back" size={26} color={Colors.darkNavy} />
          </Pressable>
          <Text style={styles.headerTitle}>Pilih Lokasi Proyek</Text>
          <Pressable onPress={goToMyLocation} style={styles.headerBtn}>
            {isLocating ? (
              <ActivityIndicator size="small" color={Colors.darkNavy} />
            ) : (
              <Ionicons name="locate" size={24} color={Colors.darkNavy} />
            )}
          </Pressable>
        </View>

        <View style={styles.mapWrap}>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={{
              latitude: initialLatitude,
              longitude: initialLongitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            onRegionChangeComplete={handleRegionChange}
          />
          <View style={styles.pinWrap} pointerEvents="none">
            <Ionicons name="location" size={44} color={Colors.primaryRed} />
          </View>
        </View>

        <View style={[styles.bottomCard, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={[styles.coords, isSettling && { color: '#B45309' }]}>
            {isSettling
              ? 'Menunggu posisi peta stabil (2 detik)...'
              : `Koordinat: ${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`}
          </Text>
          <PressableButton onPress={isSettling ? undefined : confirm}>
            <Text style={styles.btnText}>Pilih Lokasi Ini</Text>
          </PressableButton>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
    backgroundColor: '#fff',
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: Colors.darkNavy,
  },
  mapWrap: {
    flex: 1,
  },
  pinWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 36,
  },
  bottomCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  coords: {
    fontSize: 13,
    color: Colors.darkNavy,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
