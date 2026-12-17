import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { launchCamera, launchImageLibrary } from '../lib/imagePicker';
import { TextInput as PaperInput } from 'react-native-paper';
import GradientHeader from './GradientHeader';
import { showPopup } from './Popup';
import { Colors } from '../lib/theme';
import { submitProjectExpense } from '../lib/api';

const EXPENSE_TYPES = [
  { key: 'material', label: 'Material' },
  { key: 'labor_wage', label: 'Upah' },
  { key: 'operational', label: 'Operasional' },
] as const;

export default function ExpenseRequestModal({
  projectId,
  visible,
  onClose,
  onSubmitted,
}: {
  projectId: string;
  visible: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [expType, setExpType] = useState<string>('material');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setExpType('material');
    setDesc('');
    setAmount('');
    setReceiptUri(null);
  };

  const pickReceipt = () => {
    Alert.alert('Foto Struk', 'Ambil dari:', [
      {
        text: 'Kamera',
        onPress: async () => {
          try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
              showPopup({ type: 'error', title: 'Izin Diperlukan', message: 'Izin kamera diperlukan.' });
              return;
            }
            const res = await launchCamera({ quality: 0.7 });
            if (!res.canceled && res.assets[0]) setReceiptUri(res.assets[0].uri);
          } catch (e) {
            showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal membuka kamera.' });
          }
        },
      },
      {
        text: 'Galeri',
        onPress: async () => {
          try {
            const res = await launchImageLibrary({
              mediaTypes: ['images'],
              quality: 0.7,
            });
            if (!res.canceled && res.assets[0]) setReceiptUri(res.assets[0].uri);
          } catch (e) {
            showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal membuka galeri.' });
          }
        },
      },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  const handleSubmit = async () => {
    const amt = Number(amount);
    if (desc.trim().length < 3) {
      showPopup({ type: 'info', title: 'Validasi', message: 'Deskripsi biaya minimal 3 karakter.' });
      return;
    }
    if (!amt || amt <= 0) {
      showPopup({ type: 'info', title: 'Validasi', message: 'Nominal biaya harus lebih dari 0.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitProjectExpense({
        projectId,
        expenseType: expType,
        description: desc,
        amount: amt,
        receiptUri,
      });
      reset();
      onSubmitted();
      onClose();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal mengajukan biaya' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <GradientHeader
          title="Ajukan Biaya"
          subtitle="Pengeluaran di luar RAB — butuh approval admin"
          leading={
            <Pressable onPress={onClose} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </Pressable>
          }
        />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.label}>Jenis Biaya</Text>
            <View style={styles.typeRow}>
              {EXPENSE_TYPES.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => setExpType(t.key)}
                  style={[styles.typeChip, expType === t.key && styles.typeChipActive]}
                >
                  <Text style={[styles.typeChipText, expType === t.key && styles.typeChipTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <PaperInput
              label="Deskripsi Biaya"
              mode="outlined"
              value={desc}
              onChangeText={setDesc}
              multiline
              numberOfLines={3}
              style={styles.input}
              outlineColor={Colors.borderLight}
              activeOutlineColor={Colors.primaryRed}
            />

            <PaperInput
              label="Nominal (Rp)"
              mode="outlined"
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={styles.input}
              outlineColor={Colors.borderLight}
              activeOutlineColor={Colors.primaryRed}
            />

            <Text style={styles.label}>Struk / Foto Bukti (opsional)</Text>
            {receiptUri ? (
              <View style={styles.receiptWrap}>
                <Image source={{ uri: receiptUri }} style={styles.receiptImg} resizeMode="cover" />
                <Pressable onPress={() => setReceiptUri(null)} style={styles.receiptRemove}>
                  <Ionicons name="close-circle" size={22} color={Colors.primaryRed} />
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={pickReceipt} style={styles.receiptPick}>
                <Ionicons name="receipt-outline" size={20} color={Colors.primaryRed} />
                <Text style={styles.receiptPickText}>Pilih Foto Struk</Text>
              </Pressable>
            )}

            <Pressable
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>Kirim Pengajuan</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderCard,
    padding: 16,
    gap: 12,
  },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    backgroundColor: Colors.backgroundLight,
  },
  typeChipActive: { backgroundColor: '#FEE2E2', borderColor: Colors.primaryRed },
  typeChipText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  typeChipTextActive: { color: Colors.primaryRed },
  input: { backgroundColor: '#fff' },
  receiptWrap: { alignSelf: 'flex-start', position: 'relative' },
  receiptImg: { width: 90, height: 90, borderRadius: 10 },
  receiptRemove: { position: 'absolute', top: -8, right: -8 },
  receiptPick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 14,
    justifyContent: 'center',
    backgroundColor: Colors.backgroundLight,
  },
  receiptPickText: { fontSize: 13, fontWeight: '600', color: Colors.primaryRed },
  submitBtn: {
    backgroundColor: Colors.primaryRed,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
