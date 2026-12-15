import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import GradientHeader from '../../../../components/GradientHeader';
import { Colors } from '../../../../lib/theme';
import { supabase } from '../../../../lib/supabase';
import { approveQuotation, fetchProjectById } from '../../../../lib/api';
import type { Project } from '../../../../lib/types';

interface RabItemView {
  description: string;
  spec?: string | null;
  volume: number;
  unit: string;
  unit_price?: number;
  total_price: number;
}

interface QuotationView {
  id: string;
  baseAmount: number;
  serviceFee: number;
  totalAmount: number;
  items: RabItemView[];
}

function formatRupiah(n: number): string {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

export default function ClientRabDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [project, setProject] = React.useState<Project | null>(null);
  const [quotation, setQuotation] = React.useState<QuotationView | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [approving, setApproving] = React.useState(false);

  React.useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const [p, q] = await Promise.all([
          fetchProjectById(id),
          supabase
            .from('quotations')
            .select('id, base_amount, service_fee, total_amount, items, admin_approved')
            .eq('project_id', id)
            .eq('admin_approved', true)
            .order('version', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);
        setProject(p);
        if (q.data) {
          setQuotation({
            id: q.data.id as string,
            baseAmount: Number(q.data.base_amount ?? 0),
            serviceFee: Number(q.data.service_fee ?? 0),
            totalAmount: Number(q.data.total_amount ?? 0),
            items: Array.isArray(q.data.items) ? q.data.items : [],
          });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleApprove = async () => {
    if (!quotation || !id) return;
    setApproving(true);
    try {
      await approveQuotation(quotation.id, id);
      setProject((prev) => (prev ? { ...prev, status: 'awaiting_dp' } : prev));
    } catch {
      // fallback: tetap kembali, status mungkin sudah berubah
    } finally {
      setApproving(false);
      router.back();
    }
  };

  return (
    <View style={styles.container}>
      <GradientHeader
        title="RAB & Harga"
        subtitle={project?.title ?? 'Penawaran Rincian Anggaran Biaya'}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryRed} />
        </View>
      ) : !quotation ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>
            Belum ada penawaran RAB untuk proyek ini.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {quotation.items.map((it, idx) => (
            <View key={idx} style={styles.card}>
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
                    {formatRupiah(it.unit_price ?? it.total_price / (it.volume || 1))}
                  </Text>
                </View>
              </View>

              <View style={styles.subtotalRow}>
                <Text style={styles.label}>Subtotal</Text>
                <Text style={styles.subtotalValue}>{formatRupiah(it.total_price)}</Text>
              </View>
            </View>
          ))}

          <View style={styles.card}>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Subtotal Pekerjaan</Text>
              <Text style={styles.sumValue}>{formatRupiah(quotation.baseAmount)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Biaya Jasa</Text>
              <Text style={styles.sumValue}>{formatRupiah(quotation.serviceFee)}</Text>
            </View>
            <View style={[styles.sumRow, { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10, marginTop: 4 }]}>
              <Text style={styles.totalLabel}>Total Penawaran</Text>
              <Text style={styles.totalValue}>{formatRupiah(quotation.totalAmount)}</Text>
            </View>
          </View>

          {project?.status === 'negotiating' ? (
            <Pressable
              disabled={approving}
              onPress={handleApprove}
              style={[styles.approveBtn, approving && { opacity: 0.6 }]}
            >
              <Text style={styles.approveBtnText}>
                {approving ? 'Memproses...' : 'Setujui RAB'}
              </Text>
            </Pressable>
          ) : project?.status === 'awaiting_dp' ? (
            <View style={styles.dpBox}>
              <Text style={styles.dpTitle}>Menunggu Pembayaran DP (30%)</Text>
              <Text style={styles.dpDesc}>
                Nominal DP: {formatRupiah(quotation.totalAmount * 0.3)}. Setelah transfer,
                Admin akan memverifikasi agar pengerjaan segera dimulai.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  sumLabel: { fontSize: 13, color: Colors.textSecondary },
  sumValue: { fontSize: 13, fontWeight: '600', color: Colors.darkNavy },
  totalLabel: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  totalValue: { fontSize: 16, fontWeight: '700', color: Colors.primaryRed },
  approveBtn: {
    backgroundColor: Colors.primaryRed,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  approveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  dpBox: {
    marginTop: 6,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  dpTitle: { fontSize: 13, fontWeight: '700', color: '#5B21B6' },
  dpDesc: { fontSize: 12, color: '#6D28D9', marginTop: 4, lineHeight: 17 },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
});
