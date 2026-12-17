import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../lib/theme';
import FadeSlideIn from './FadeSlideIn';

export interface PickerOption {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  destructive?: boolean;
}

interface Props {
  visible: boolean;
  title: string;
  message?: string;
  options: PickerOption[];
  cancelText?: string;
  cancelDisabled?: boolean;
  secondaryText?: string;
  secondaryDisabled?: boolean;
  onSecondaryPress?: () => void;
  onClose: () => void;
}

export default function OptionPickerDialog({
  visible,
  title,
  message,
  options,
  cancelText = 'Batal',
  cancelDisabled = false,
  secondaryText,
  secondaryDisabled = false,
  onSecondaryPress,
  onClose,
}: Props) {
  // Susun opsi per baris, maksimal 2 kartu per baris
  const rows: PickerOption[][] = [];
  for (let i = 0; i < options.length; i += 2) {
    rows.push(options.slice(i, i + 2));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <FadeSlideIn beginY={12} duration={200} style={styles.dialogWrap}>
          <View style={styles.card}>
            <Text style={styles.title}>{title}</Text>
            {message ? <Text style={styles.message}>{message}</Text> : null}
            <View style={styles.options}>
              {rows.map((row, ri) => (
                <View key={ri} style={styles.optionRow}>
                  {row.map((opt, oi) => (
                    <Pressable
                      key={oi}
                      onPress={() => {
                        onClose();
                        // Tunggu Modal selesai dismiss sebelum launch picker,
                        // supaya activity baru (kamera/galeri) tidak bentrok
                        setTimeout(() => opt.onPress(), 300);
                      }}
                      style={[
                        styles.optionCard,
                        opt.destructive && styles.optionCardDestructive,
                      ]}
                    >
                      {opt.icon ? (
                        <Ionicons
                          name={opt.icon}
                          size={18}
                          color={opt.destructive ? '#DC2626' : Colors.primaryRed}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.optionText,
                          opt.destructive && styles.optionTextDestructive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                  {row.length === 1 ? <View style={styles.optionSpacer} /> : null}
                </View>
              ))}
            </View>
            <View style={styles.actions}>
              {!cancelDisabled ? (
                <Pressable onPress={onClose} style={styles.actionBtn}>
                  <Text style={styles.cancelText}>{cancelText}</Text>
                </Pressable>
              ) : null}
              {onSecondaryPress && !secondaryDisabled ? (
                <Pressable
                  onPress={() => {
                    onClose();
                    setTimeout(() => onSecondaryPress(), 300);
                  }}
                  style={[styles.actionBtn, styles.secondaryBtn]}
                >
                  <Text style={styles.secondaryText}>{secondaryText}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </FadeSlideIn>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  dialogWrap: {
    width: '100%',
  },
  card: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.darkNavy,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  options: {
    width: '100%',
    marginTop: 16,
    gap: 10,
  },
  optionRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  optionCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  optionSpacer: {
    flex: 1,
  },
  optionCardDestructive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  optionTextDestructive: {
    color: '#DC2626',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
  },
  secondaryBtn: {
    backgroundColor: Colors.primaryRed,
    borderColor: Colors.primaryRed,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});
