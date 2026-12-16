import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GradientHeader from '../../../../components/GradientHeader';
import FadeSlideIn from '../../../../components/FadeSlideIn';
import { Colors } from '../../../../lib/theme';
import { supabase } from '../../../../lib/supabase';

interface RabItemView {
  description: string;
  spec?: string | null;
  volume: number;
  unit: string;
  unit_price: number;
  total_price: number;
}

export default function MandorRabDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = React.useState<RabItemView[]>([]);
  const [totalAmount, setTotalAmount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const { data } = await supabase
          .from('quotations')
          .select('items, base_amount, total_amount')
          .eq('project_id', id)
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) {
          setItems(Array.isArray(data.items) ? data.items : []);
          setTotalAmount(Number(data.base_amount || data.total_amount || 0));
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  return (
    <LinearGradient
      colors={Colors.bgGradient}
      style={styles.container}
    >
      <GradientHeader
        title="Rincian RAB Proyek"
        subtitle="Daftar item pekerjaan & material"
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
      />

      {!loading && (
        <ScrollView contentContainerStyle={styles.content}>
          {items.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>Belum ada item RAB untuk proyek ini.</Text>
            </View>
          ) : (
            items.map((it, idx) => (
              <FadeSlideIn key={idx} beginY={14} delay={Math.min(idx * 50, 300)}>
              <View style={styles.card}>
                <Text style={styles.itemBadge}>Item #{idx + 1}</Text>

                <Text style={styles.label}>Uraian Pekerjaan</Text>
                <Text style={styles.value}>{it.description}</Text>

                {it.spec ? (
                  <>
                    <Text style={styles.label}>Spesifikasi (RKS / Mutu)</Text>
                    <Text style={styles.value}>{it.spec}</Text>
                  </>
                ) : null}

                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Volume & Satuan</Text>
                    <Text style={styles.value}>
                      {it.volume} {it.unit}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Harga Satuan</Text>
                    <Text style={styles.value}>
                      Rp {Math.round(it.unit_price || 0).toLocaleString('id-ID')}
                    </Text>
                  </View>
                </View>

                <View style={styles.subtotalRow}>
                  <Text style={styles.label}>Subtotal</Text>
                  <Text style={styles.subtotalValue}>
                    Rp {Math.round(it.total_price || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
              </View>
              </FadeSlideIn>
            ))
          )}

          {items.length > 0 && (
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Total RAB Modal</Text>
              <Text style={styles.totalValue}>
                Rp {Math.round(totalAmount).toLocaleString('id-ID')}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  itemBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryRed,
    marginBottom: 4,
  },
  label: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary, marginTop: 4 },
  value: { fontSize: 14, fontWeight: '600', color: Colors.darkNavy },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
  subtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 8,
  },
  subtotalValue: { fontSize: 15, fontWeight: '700', color: Colors.darkNavy },
  totalCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: Colors.darkNavy },
  totalValue: { fontSize: 17, fontWeight: '700', color: Colors.primaryRed },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
});
