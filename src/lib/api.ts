import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { Image } from 'react-native';
import { supabase } from './supabase';
import {
  bindCacheUser,
  cachedFetch,
  cacheUserId,
  getCached,
  invalidateCache,
  peekCached,
  setCached,
} from './cache';
import { sanitizeText } from './security';
import { base64ToArrayBuffer, friendlyError, isWithinIndonesiaBounds } from './utils';
import { projectFromJson, type Project, type UserRole } from './types';

export interface PickedPhoto {
  uri: string;
}

const MAX_IMAGE_DIM = 1920;
const LIST_TTL_MS = 20_000;
const LIST_STALE_MS = 5 * 60_000;
const DETAIL_TTL_MS = 20_000;
const UNITS_TTL_MS = 24 * 60 * 60_000;
const NAME_TTL_MS = 10 * 60_000;
const CHAT_TTL_MS = 15_000;
const CHAT_STALE_MS = 60_000;
const SIGNED_URL_TTL_MS = 45 * 60 * 1000;

export const CHAT_PAGE_SIZE = 50;
const CHAT_COLUMNS =
  'id, project_id, sender_id, message_type, content, quotation_id, created_at, seen';

function scopedKey(suffix: string, userId: string | null): string {
  return `u:${userId ?? 'anon'}:${suffix}`;
}

async function currentUid(): Promise<string | null> {
  const bound = cacheUserId();
  if (bound) return bound;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function requireSessionUser(): Promise<{ id: string }> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');
  return user;
}

function dropListCache(userId: string | null, projectId?: string): void {
  invalidateCache(scopedKey('list:projects', userId));
  if (!projectId) return;
  invalidateCache(scopedKey(`project:${projectId}`, userId));
  invalidateCache(scopedKey(`logs:${projectId}`, userId));
}

// Kompres gambar (resize maks 1920px + JPEG 0.72) lalu baca bytes.
// Ukuran file jadi jauh lebih kecil → upload jauh lebih cepat.
// Semua format (HEIC/PNG/dll) dinormalisasi ke JPEG.
async function imageUriToBytes(uri: string): Promise<ArrayBuffer> {
  let targetUri = uri;
  try {
    const { width, height } = await new Promise<{ width: number; height: number }>(
      (resolve, reject) =>
        Image.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject),
    );
    const maxDim = Math.max(width, height);
    const actions =
      maxDim > MAX_IMAGE_DIM
        ? [{ resize: { width: Math.round((width * MAX_IMAGE_DIM) / maxDim) } }]
        : [];
    const rendered = await ImageManipulator.manipulateAsync(targetUri, actions, {
      compress: 0.72,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    targetUri = rendered.uri;
  } catch {
    // manipulasi gagal — fallback upload file asli
  }
  const file = new File(targetUri);
  const base64 = await file.base64();
  return base64ToArrayBuffer(base64);
}

// Upload banyak gambar secara PARALEL (bukan antri 1 per 1)
async function uploadImagesToStorage(
  bucket: string,
  dirPath: string,
  uris: string[],
  namePrefix = '',
): Promise<string[]> {
  return Promise.all(
    uris.map(async (uri, i) => {
      const bytes = await imageUriToBytes(uri);
      const path = `${dirPath}/${namePrefix}${Date.now()}_${i}.jpg`;
      const { error } = await supabase.storage
        .from(bucket)
        .upload(path, bytes, { contentType: 'image/jpeg' });
      if (error) throw error;
      return path;
    }),
  );
}

export async function getCurrentUserRole(): Promise<UserRole | null> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data || data.is_active !== true) return null;

    const role = data.role as string;
    if (role === 'client' || role === 'mandor' || role === 'admin') return role;
    return null;
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat peran pengguna.'));
  }
}

export async function getCurrentUserName(): Promise<string | null> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) return null;
    const { data } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();
    return (data?.full_name as string) ?? null;
  } catch {
    return null;
  }
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(friendlyError(error, 'Login gagal. Silakan coba lagi.'));
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  fullName: string;
  normalizedPhone: string;
}) {
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        full_name: params.fullName.trim(),
        phone: params.normalizedPhone,
      },
    },
  });
  if (error) {
    throw new Error(friendlyError(error, 'Pendaftaran gagal. Silakan coba lagi.'));
  }
  // Supabase returns a fake success for already-registered emails and sends
  // no OTP — detect via empty identities and tell the user to log in instead.
  const identities = data.user?.identities;
  if (identities && identities.length === 0) {
    throw new Error('Email ini sudah terdaftar. Silakan langsung masuk.');
  }
}

export async function verifyEmailOtp(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'signup',
  });
  if (error) {
    throw new Error(friendlyError(error, 'Kode OTP salah atau sudah kedaluwarsa.'));
  }
}

export async function resendEmailOtp(email: string) {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
  });
  if (error) {
    throw new Error(friendlyError(error, 'Gagal mengirim ulang kode OTP.'));
  }
}

export async function signOut() {
  bindCacheUser(null);
  try {
    // scope global: cabut refresh token di server — butuh network
    await supabase.auth.signOut();
  } catch {
    // network gagal — tetap hapus sesi lokal supaya user benar-benar logout
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  }
}

export function peekProjects(): Project[] | null {
  return peekCached<Project[]>(scopedKey('list:projects', cacheUserId()));
}

export async function fetchProjects(opts?: { force?: boolean }): Promise<Project[]> {
  const uid = await currentUid();
  try {
    return await cachedFetch(
      scopedKey('list:projects', uid),
      LIST_TTL_MS,
      async () => {
        const { data, error } = await supabase
          .from('projects')
          .select()
          .order('created_at', { ascending: false });
        if (error) throw error;
        return (data as Record<string, unknown>[]).map(projectFromJson);
      },
      { force: opts?.force, staleTtlMs: LIST_STALE_MS },
    );
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat daftar proyek.'));
  }
}

export async function getSignedPhotoUrls(paths: string[]): Promise<string[]> {
  const results = await Promise.all(
    paths.map((path) =>
      cachedFetch(
        `signedUrl:${path}`,
        SIGNED_URL_TTL_MS,
        async () => {
          const { data, error } = await supabase.storage
            .from('project-photos')
            .createSignedUrl(path, 3600);
          if (error) throw error;
          return data?.signedUrl ?? '';
        },
        { cacheIf: (url) => url.length > 0, staleTtlMs: 10 * 60 * 1000 },
      ).catch(() => ''),
    ),
  );
  return results.filter(Boolean);
}

export async function createProjectRequest(params: {
  title: string;
  category: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  photos?: PickedPhoto[];
}) {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) throw new Error('Sesi tidak ditemukan');
    if (!isWithinIndonesiaBounds(params.latitude, params.longitude)) {
      throw new Error('Lokasi proyek harus berada di wilayah Indonesia');
    }

    const { data: inserted, error } = await supabase
      .from('projects')
      .insert({
        client_id: user.id,
        title: params.title.trim(),
        category: params.category.trim(),
        description: params.description.trim(),
        address: params.address.trim(),
        latitude: params.latitude,
        longitude: params.longitude,
      })
      .select('id')
      .single();
    if (error) throw error;

    const projectId = inserted.id as string;
    const photos = params.photos ?? [];

    if (photos.length > 0) {
      try {
        const uploadedPaths = await uploadImagesToStorage(
          'project-photos',
          `${projectId}/${user.id}`,
          photos.map((p) => p.uri),
        );
        const { error: updErr } = await supabase
          .from('projects')
          .update({ photo_paths: uploadedPaths })
          .eq('id', projectId);
        if (updErr) throw updErr;
      } catch (uploadErr) {
        try {
          await supabase.from('projects').delete().eq('id', projectId);
        } catch {
          // rollback best-effort
        }
        throw new Error(
          friendlyError(uploadErr, 'Gagal mengunggah foto. Pengajuan survei dibatalkan.'),
        );
      }
    }
    dropListCache(user.id);
  } catch (e) {
    if (e instanceof Error && e.message) throw e;
    throw new Error(friendlyError(e, 'Gagal membuat permintaan survei.'));
  }
}

export interface ApprovedQuotation {
  id: string;
  projectId: string;
  baseAmount: number;
  serviceFee: number;
  totalAmount: number;
  items: {
    description: string;
    spec?: string | null;
    volume: number;
    unit: string;
    unit_price?: number;
    total_price: number;
  }[];
}

export async function fetchApprovedQuotationForProject(
  projectId: string,
): Promise<ApprovedQuotation | null> {
  try {
    const { data, error } = await supabase
      .from('quotations')
      .select('id, project_id, base_amount, service_fee, total_amount, items')
      .eq('project_id', projectId)
      .eq('admin_approved', true)
      .in('status', ['sent', 'approved'])
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id as string,
      projectId: data.project_id as string,
      baseAmount: Number(data.base_amount ?? 0),
      serviceFee: Number(data.service_fee ?? 0),
      totalAmount: Number(data.total_amount ?? 0),
      items: Array.isArray(data.items) ? data.items : [],
    };
  } catch {
    return null;
  }
}

export async function approveQuotation(quotationId: string) {
  try {
    // Wajib lewat RPC SECURITY DEFINER — memvalidasi client pemilik, status
    // project 'negotiating', quotation versi terbaru 'sent', lalu update
    // quotation + project + insert termin payments + audit log.
    // Tidak ada fallback update langsung (ditutup migrasi 015).
    const { error } = await supabase.rpc('rpc_approve_quotation', {
      p_quotation_id: quotationId,
    });
    if (error) throw error;
  } catch (e: unknown) {
    console.error('[approveQuotation] error:', e);
    const detail =
      e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : '';
    throw new Error(detail ? `Gagal menyetujui RAB: ${detail}` : 'Gagal menyetujui RAB.');
  }
}

export async function requestQuotationRevision(params: {
  quotationId: string;
  notes: string;
}) {
  try {
    const { error } = await supabase.rpc('rpc_request_revision', {
      p_quotation_id: params.quotationId,
      p_notes: params.notes.trim(),
    });
    if (error) throw error;
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal meminta revisi RAB.'));
  }
}

export interface ProfileData {
  fullName: string;
  phone: string;
  email: string;
  role: string;
  avatarUrl: string | null;
}

const AVATAR_BUCKET = 'avatars';
const avatarPath = (userId: string) => `${userId}/avatar.jpg`;

export async function getProfile(): Promise<ProfileData> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) throw new Error('Sesi tidak ditemukan.');

    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, phone, role')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;

    // avatar_url opsional — kolom mungkin belum ada di semua environment
    let avatarUrl: string | null = null;
    try {
      const { data: av } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', user.id)
        .maybeSingle();
      avatarUrl = (av?.avatar_url as string) ?? null;
    } catch {
      avatarUrl = null;
    }

    return {
      fullName: (data?.full_name as string) ?? '',
      phone: (data?.phone as string) ?? '',
      email: user.email ?? '',
      role: (data?.role as string) ?? '',
      avatarUrl,
    };
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat profil.'));
  }
}

export async function getAvatarDisplayUrl(stored: string | null): Promise<string | null> {
  if (!stored) return null;
  if (stored.startsWith('http')) return stored;
  try {
    const { data, error } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(stored, 60 * 60);
    if (error) return null;
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

export async function uploadAvatar(localUri: string): Promise<void> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) throw new Error('Sesi tidak ditemukan.');

    const bytes = await imageUriToBytes(localUri);
    const path = avatarPath(user.id);

    const { error: upErr } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
    if (upErr) throw upErr;

    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: path })
      .eq('id', user.id);
    if (error) throw error;
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal mengunggah foto profil.'));
  }
}

export async function updateProfile(params: {
  fullName: string;
  phone: string;
}): Promise<void> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) throw new Error('Sesi tidak ditemukan.');

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: params.fullName.trim(),
        phone: params.phone.trim(),
      })
      .eq('id', user.id);
    if (error) throw error;
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memperbarui profil.'));
  }
}

export async function changePassword(params: {
  email: string;
  oldPassword: string;
  newPassword: string;
}): Promise<void> {
  try {
    // Verifikasi password lama dengan re-auth — gagal = password salah
    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: params.email.trim(),
      password: params.oldPassword,
    });
    if (signErr) {
      throw new Error('Password lama salah. Silakan coba lagi.');
    }

    const { error } = await supabase.auth.updateUser({
      password: params.newPassword,
    });
    if (error) throw error;
  } catch (e) {
    if (e instanceof Error && e.message) throw e;
    throw new Error(friendlyError(e, 'Gagal mengganti password.'));
  }
}

export function peekProject(projectId: string): Project | null {
  return peekCached<Project>(scopedKey(`project:${projectId}`, cacheUserId()));
}

export async function fetchProjectById(
  projectId: string,
  opts?: { force?: boolean },
): Promise<Project | null> {
  const uid = await currentUid();
  try {
    return await cachedFetch(
      scopedKey(`project:${projectId}`, uid),
      DETAIL_TTL_MS,
      async () => {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('id', projectId)
          .maybeSingle();
        if (error) throw error;
        if (!data) return null;
        return projectFromJson(data as Record<string, unknown>);
      },
      { force: opts?.force, staleTtlMs: LIST_STALE_MS, cacheIf: (row) => row !== null },
    );
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat detail proyek.'));
  }
}

export async function claimProjectForSurvey(projectId: string): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');

    const { error } = await supabase
      .from('projects')
      .update({
        mandor_id: user.id,
        surveyor_id: user.id,
        status: 'negotiating',
      })
      .eq('id', projectId);
    if (error) throw error;
    dropListCache(user.id, projectId);
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal mengklaim proyek untuk survei.'));
  }
}

export async function submitProjectRab(
  projectId: string,
  items: {
    division?: string;
    description: string;
    spec?: string;
    costType?: 'material' | 'upah' | 'borongan';
    volume: number;
    unit: string;
    unitPrice: number;
  }[],
): Promise<void> {
  try {
    const totalAmount = items.reduce((sum, item) => sum + item.volume * item.unitPrice, 0);

    const { data: existingQ } = await supabase
      .from('quotations')
      .select('version')
      .eq('project_id', projectId)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextVersion = existingQ?.version ? Number(existingQ.version) + 1 : 1;

    const itemsJson = items.map((item) => {
      const subtotal = item.volume * item.unitPrice;
      const weightPercent = totalAmount > 0 ? Number(((subtotal / totalAmount) * 100).toFixed(2)) : 0;
      return {
        division: item.division ?? null,
        description: item.description,
        spec: item.spec ?? null,
        cost_type: item.costType ?? 'borongan',
        volume: item.volume,
        unit: item.unit,
        unit_price: item.unitPrice,
        total_price: subtotal,
        weight_percent: weightPercent,
      };
    });

    const dpAmount = Math.round(totalAmount * 0.3);
    const midAmount = Math.round(totalAmount * 0.4);
    const finalAmount = Math.max(1, totalAmount - dpAmount - midAmount);

    const defaultTerminPlan = [
      { termin_name: 'DP Awal (30%)', percent: 30, amount_idr: dpAmount },
      { termin_name: 'Termin Progres 50% (40%)', percent: 40, amount_idr: midAmount },
      { termin_name: 'Pelunasan 100% (30%)', percent: 30, amount_idr: finalAmount },
    ];

    const { data: quotation, error: qErr } = await supabase
      .from('quotations')
      .insert({
        project_id: projectId,
        version: nextVersion,
        items: itemsJson,
        termin_plan: defaultTerminPlan,
        estimated_days: 14,
        base_amount: totalAmount,
        total_amount: totalAmount,
        admin_approved: false,
      })
      .select('id')
      .single();
    if (qErr) throw qErr;

    const rows = items.map((item) => {
      const subtotal = item.volume * item.unitPrice;
      const weightPercent = totalAmount > 0 ? Number(((subtotal / totalAmount) * 100).toFixed(2)) : 0;
      return {
        quotation_id: quotation.id,
        project_id: projectId,
        division: item.division ?? null,
        description: item.description,
        spec: item.spec ?? null,
        cost_type: item.costType ?? 'borongan',
        volume: item.volume,
        unit: item.unit,
        unit_price: item.unitPrice,
        total_price: subtotal,
        weight_percent: weightPercent,
      };
    });

    const { error: itemsErr } = await supabase.from('rab_items').insert(rows);
    if (itemsErr) throw itemsErr;
    dropListCache(await currentUid(), projectId);
  } catch (e: unknown) {
    console.error('[submitProjectRab] error:', e);
    const detail =
      e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : String(e);
    throw new Error(`Gagal mengirim RAB: ${detail}`);
  }
}

export async function fetchDailyLogs(
  projectId: string,
  opts?: { force?: boolean },
): Promise<
  {
    id: string;
    projectId: string;
    mandorId: string | null;
    notes: string;
    progressPercent: number;
    photoPaths: string[];
    createdAt: string;
  }[]
> {
  const uid = await currentUid();
  try {
    return await cachedFetch(
      scopedKey(`logs:${projectId}`, uid),
      LIST_TTL_MS,
      async () => {
        const { data, error } = await supabase
          .from('project_logs')
          .select('id, project_id, mandor_id, notes, progress_percentage, photo_paths, created_at')
          .eq('project_id', projectId)
          .order('progress_percentage', { ascending: false })
          .order('created_at', { ascending: false });
        if (error) throw error;
        return (data ?? []).map((row: Record<string, unknown>) => ({
          id: row.id as string,
          projectId: row.project_id as string,
          mandorId: (row.mandor_id as string) ?? null,
          notes: (row.notes as string) ?? '',
          progressPercent: Number(row.progress_percentage ?? 0),
          photoPaths: ((row.photo_paths as unknown[]) ?? []).map(String),
          createdAt: row.created_at as string,
        }));
      },
      { force: opts?.force, staleTtlMs: LIST_STALE_MS },
    );
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat laporan harian.'));
  }
}

export async function submitDailyLog(params: {
  projectId: string;
  notes: string;
  progressPercent: number;
  photoUris: string[];
}): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');

    const uploadedPaths = await uploadImagesToStorage(
      'project-photos',
      `${params.projectId}/${user.id}`,
      params.photoUris,
      'log_',
    );

    const clientReportId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
    const { error } = await supabase.from('project_logs').insert({
      client_report_id: clientReportId,
      project_id: params.projectId,
      mandor_id: user.id,
      progress_percentage: params.progressPercent,
      notes: params.notes.trim(),
      photo_paths: uploadedPaths,
    });
    if (error) throw error;
    invalidateCache(scopedKey(`logs:${params.projectId}`, user.id));
  } catch (e) {
    const raw =
      e instanceof Error
        ? e.message
        : ((e as { message?: string })?.message ?? '');
    throw new Error(
      raw || friendlyError(e, 'Gagal mengirim laporan harian.'),
    );
  }
}

export async function updateProjectStatus(
  projectId: string,
  status: 'pending_survey' | 'negotiating' | 'awaiting_dp' | 'in_progress' | 'completed' | 'cancelled',
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { status };
    if (status === 'completed') {
      const warrantyEnd = new Date();
      warrantyEnd.setMonth(warrantyEnd.getMonth() + 3);
      payload.warranty_end_date = warrantyEnd.toISOString();
    }
    const { error } = await supabase.from('projects').update(payload).eq('id', projectId);
    if (error) throw error;
    dropListCache(await currentUid(), projectId);
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memperbarui status proyek.'));
  }
}

export interface UnitOption {
  code: string;
  name: string;
  category: string;
}

const FALLBACK_UNITS: UnitOption[] = [
      { code: 'm2', name: 'Meter Persegi', category: 'Luas' },
      { code: 'm3', name: 'Meter Kubik', category: 'Volume' },
      { code: 'm', name: 'Meter', category: 'Panjang' },
      { code: 'sak', name: 'Sak / Kantong', category: 'Kemasan' },
      { code: 'kg', name: 'Kilogram', category: 'Berat' },
      { code: 'batang', name: 'Batang', category: 'Material' },
      { code: 'lembar', name: 'Lembar', category: 'Material' },
      { code: 'unit', name: 'Unit', category: 'Material' },
      { code: 'ls', name: 'Lump Sum', category: 'Jasa' },
];

export async function fetchUnits(): Promise<UnitOption[]> {
  try {
    return await cachedFetch(
      'ref:units',
      UNITS_TTL_MS,
      async () => {
        const { data, error } = await supabase
          .from('units')
          .select('code, name, category')
          .order('category', { ascending: true });
        if (error) throw error;
        const rows = (data ?? []) as UnitOption[];
        if (rows.length === 0) throw new Error('units empty');
        return rows;
      },
      { staleTtlMs: UNITS_TTL_MS, cacheIf: (rows) => rows.length > 0 },
    );
  } catch {
    return FALLBACK_UNITS;
  }
}

export async function getProfileNames(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return {};
  const uid = await currentUid();
  const map: Record<string, string> = {};
  const missing: string[] = [];
  for (const id of unique) {
    const hit = getCached<string>(scopedKey(`name:${id}`, uid));
    if (hit !== null) map[id] = hit;
    else missing.push(id);
  }
  if (missing.length === 0) return map;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', missing);
    if (error) throw error;
    for (const row of data ?? []) {
      const name = (row.full_name as string) ?? 'Pengguna';
      map[row.id as string] = name;
      setCached(scopedKey(`name:${row.id as string}`, uid), name, NAME_TTL_MS, NAME_TTL_MS);
    }
    return map;
  } catch {
    return map;
  }
}

export interface ProjectPayment {
  id: string;
  projectId: string;
  quotationId: string;
  terminOrder: number;
  terminName: string;
  amount: number;
  proofImagePath: string | null;
  status: 'unpaid' | 'pending_verification' | 'verified' | 'rejected' | string;
  rejectionReason: string | null;
  uploadAttemptCount: number;
}

export async function fetchProjectPayments(projectId: string): Promise<ProjectPayment[]> {
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .eq('project_id', projectId)
      .order('termin_order', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: row.project_id as string,
      quotationId: row.quotation_id as string,
      terminOrder: Number(row.termin_order ?? 0),
      terminName: (row.termin_name as string) ?? '',
      amount: Number(row.amount ?? 0),
      proofImagePath: (row.proof_image_path as string) ?? null,
      status: (row.status as string) ?? 'unpaid',
      rejectionReason: (row.rejection_reason as string) ?? null,
      uploadAttemptCount: Number(row.upload_attempt_count ?? 0),
    }));
  } catch {
    return [];
  }
}

export async function getPaymentProofUrl(path: string): Promise<string | null> {
  try {
    const { data } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

export async function requestRabRevision(
  quotationId: string,
  notes: string,
): Promise<void> {
  try {
    // RPC SECURITY DEFINER — dua fase:
    //  negotiating + quotation 'sent'      → revisi sebelum approve
    //  awaiting_dp + quotation 'approved'  → revisi setelah approve:
    //    payments dibatalkan, project kembali 'negotiating'
    const { error } = await supabase.rpc('rpc_request_revision', {
      p_quotation_id: quotationId,
      p_notes: notes,
    });
    if (error) throw error;
  } catch (e: unknown) {
    console.error('[requestRabRevision] error:', e);
    const detail =
      e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : String(e);
    throw new Error(`Gagal mengirim permintaan revisi: ${detail}`);
  }
}

async function uploadProofToPayment(params: {
  projectId: string;
  paymentId: string;
  imageUri: string;
  attempts: number;
}): Promise<void> {
  const bytes = await imageUriToBytes(params.imageUri);
  const path = `${params.projectId}/${params.paymentId}/bukti_${Date.now()}.jpg`;
  const { error: upErr } = await supabase.storage
    .from('payment-proofs')
    .upload(path, bytes, { contentType: 'image/jpeg' });
  if (upErr) throw upErr;

  const { error: updErr } = await supabase
    .from('payments')
    .update({
      proof_image_path: path,
      status: 'pending_verification',
      upload_attempt_count: params.attempts + 1,
    })
    .eq('id', params.paymentId);
  if (updErr) throw updErr;
}

export async function submitPaymentProof(params: {
  payment: ProjectPayment;
  imageUri: string;
}): Promise<void> {
  try {
    const { payment } = params;
    if (payment.status === 'pending_verification') {
      throw new Error('Bukti transfer sudah dikirim dan menunggu verifikasi admin.');
    }
    if (payment.status === 'verified') {
      throw new Error('Pembayaran ini sudah terverifikasi.');
    }
    if (payment.status === 'cancelled') {
      throw new Error('Tagihan ini sudah dibatalkan (RAB direvisi).');
    }
    await uploadProofToPayment({
      projectId: payment.projectId,
      paymentId: payment.id,
      imageUri: params.imageUri,
      attempts: payment.uploadAttemptCount,
    });
  } catch (e) {
    const raw =
      e instanceof Error ? e.message : ((e as { message?: string })?.message ?? '');
    throw new Error(raw || friendlyError(e, 'Gagal mengunggah bukti transfer.'));
  }
}

export async function submitDpProof(params: {
  projectId: string;
  quotationId: string;
  amount: number;
  imageUri: string;
}): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');

    // Cari payment DP (termin 1) yang sudah ada untuk quotation ini
    const { data: existing, error: findErr } = await supabase
      .from('payments')
      .select('id, status, upload_attempt_count')
      .eq('quotation_id', params.quotationId)
      .eq('termin_order', 1)
      .maybeSingle();
    if (findErr) throw findErr;

    if (existing?.status === 'pending_verification') {
      throw new Error('Bukti transfer sudah dikirim dan menunggu verifikasi admin.');
    }
    if (existing?.status === 'verified') {
      throw new Error('DP sudah terverifikasi.');
    }

    let paymentId = existing?.id as string | undefined;
    let attempts = Number(existing?.upload_attempt_count ?? 0);
    if (!paymentId) {
      const { data: inserted, error: insErr } = await supabase
        .from('payments')
        .insert({
          project_id: params.projectId,
          quotation_id: params.quotationId,
          termin_order: 1,
          termin_name: 'DP (30%)',
          amount: Math.round(params.amount),
        })
        .select('id')
        .single();
      if (insErr) throw insErr;
      paymentId = inserted.id as string;
    }

    await uploadProofToPayment({
      projectId: params.projectId,
      paymentId,
      imageUri: params.imageUri,
      attempts,
    });
  } catch (e) {
    const raw =
      e instanceof Error ? e.message : ((e as { message?: string })?.message ?? '');
    throw new Error(raw || friendlyError(e, 'Gagal mengunggah bukti transfer.'));
  }
}

export interface ChatMessage {
  id: string;
  projectId: string;
  senderId: string;
  senderName: string | null;
  messageType: string;
  content: string;
  quotationId: string | null;
  createdAt: string;
  /** true = penerima sudah melihat pesan ini */
  seen: boolean;
  /** Signed URL untuk messageType 'image' (content berisi storage path) */
  imageUrl?: string | null;
}

export interface FetchChatOptions {
  /** Ambil halaman lebih lama dari timestamp ini (ISO). Tidak masuk cache halaman terbaru. */
  before?: string;
  force?: boolean;
}

export function peekChatMessages(projectId: string): ChatMessage[] | null {
  return peekCached<ChatMessage[]>(scopedKey(`chat:${projectId}:latest`, cacheUserId()));
}

function mapChatRow(row: Record<string, unknown>, names: Record<string, string>): ChatMessage {
  const senderId = row.sender_id as string;
  return {
    id: row.id as string,
    projectId: row.project_id as string,
    senderId,
    senderName: names[senderId] ?? null,
    messageType: (row.message_type as string) ?? 'text',
    content: (row.content as string) ?? '',
    quotationId: (row.quotation_id as string) ?? null,
    createdAt: row.created_at as string,
    seen: Boolean(row.seen),
  };
}

async function attachChatImageUrls(list: ChatMessage[]): Promise<void> {
  const missing: string[] = [];
  for (const message of list) {
    if (message.messageType !== 'image' || !message.content) continue;
    const hit = getCached<string>(`chatSigned:${message.content}`);
    if (hit) {
      message.imageUrl = hit;
      continue;
    }
    missing.push(message.content);
  }
  const unique = [...new Set(missing)];
  if (unique.length === 0) return;
  try {
    const { data, error } = await supabase.storage.from('chat-images').createSignedUrls(unique, 3600);
    if (error) throw error;
    const byPath = new Map<string, string>();
    for (const item of data ?? []) {
      if (!item.path || !item.signedUrl || item.error) continue;
      byPath.set(item.path, item.signedUrl);
      setCached(`chatSigned:${item.path}`, item.signedUrl, SIGNED_URL_TTL_MS, 10 * 60 * 1000);
    }
    for (const message of list) {
      if (message.messageType !== 'image' || !message.content || message.imageUrl) continue;
      message.imageUrl = byPath.get(message.content) ?? null;
    }
  } catch {
    await Promise.all(
      list.map(async (message) => {
        if (message.messageType !== 'image' || !message.content || message.imageUrl) return;
        message.imageUrl = await getChatImageSignedUrl(message.content);
      }),
    );
  }
}

async function loadChatPage(projectId: string, before?: string): Promise<ChatMessage[]> {
  let query = supabase
    .from('chat_messages')
    .select(CHAT_COLUMNS)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(CHAT_PAGE_SIZE);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  const rows = ((data ?? []) as Record<string, unknown>[]).reverse();
  const names = await getProfileNames(rows.map((row) => row.sender_id as string));
  const list = rows.map((row) => mapChatRow(row, names));
  await attachChatImageUrls(list);
  return list;
}

export async function fetchChatMessages(
  projectId: string,
  opts?: FetchChatOptions,
): Promise<ChatMessage[]> {
  try {
    if (opts?.before) return await loadChatPage(projectId, opts.before);
    const uid = await currentUid();
    return await cachedFetch(
      scopedKey(`chat:${projectId}:latest`, uid),
      CHAT_TTL_MS,
      () => loadChatPage(projectId),
      { force: opts?.force, staleTtlMs: CHAT_STALE_MS },
    );
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal memuat percakapan.'));
  }
}

async function insertChatRow(row: {
  project_id: string;
  sender_id: string;
  message_type: 'text' | 'image';
  content: string;
}): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert(row)
    .select(CHAT_COLUMNS)
    .single();
  if (error) throw error;
  invalidateCache(scopedKey(`chat:${row.project_id}`, row.sender_id));
  return mapChatRow(data as Record<string, unknown>, {});
}

export async function sendChatMessage(projectId: string, content: string): Promise<ChatMessage> {
  const trimmed = sanitizeText(content, 3000);
  if (!trimmed) throw new Error('Pesan kosong.');
  try {
    const user = await requireSessionUser();
    return await insertChatRow({
      project_id: projectId,
      sender_id: user.id,
      message_type: 'text',
      content: trimmed,
    });
  } catch (e) {
    if (e instanceof Error && e.message === 'Pesan kosong.') throw e;
    throw new Error(friendlyError(e, 'Gagal mengirim pesan.'));
  }
}

export async function sendChatImageMessage(
  projectId: string,
  imageUri: string,
): Promise<ChatMessage> {
  try {
    const user = await requireSessionUser();
    const bytes = await imageUriToBytes(imageUri);
    const path = `${projectId}/${user.id}/${Date.now()}.jpg`;
    const { error: upErr } = await supabase.storage
      .from('chat-images')
      .upload(path, bytes, { contentType: 'image/jpeg' });
    if (upErr) throw upErr;
    const sent = await insertChatRow({
      project_id: projectId,
      sender_id: user.id,
      message_type: 'image',
      content: path,
    });
    sent.imageUrl = await getChatImageSignedUrl(path);
    return sent;
  } catch (e) {
    throw new Error(friendlyError(e, 'Gagal mengirim gambar.'));
  }
}

/** Ambil signed URL untuk satu path gambar chat. Hasil di-cache sampai mendekati masa berlaku. */
export async function getChatImageSignedUrl(path: string): Promise<string | null> {
  if (!path) return null;
  const hit = getCached<string>(`chatSigned:${path}`);
  if (hit) return hit;
  try {
    return await cachedFetch(
      `chatSigned:${path}`,
      SIGNED_URL_TTL_MS,
      async () => {
        const { data, error } = await supabase.storage.from('chat-images').createSignedUrl(path, 3600);
        if (error) throw error;
        return data?.signedUrl ?? '';
      },
      { cacheIf: (url) => url.length > 0, staleTtlMs: 10 * 60 * 1000 },
    ).then((url) => url || null);
  } catch {
    return null;
  }
}

export async function fetchUnreadChatCount(projectId: string): Promise<number> {
  try {
    const user = await requireSessionUser();
    const { count, error } = await supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', projectId)
      .eq('seen', false)
      .neq('sender_id', user.id);
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

const seenTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function markChatMessagesSeenNow(projectId: string): Promise<void> {
  try {
    const user = await requireSessionUser();
    await supabase
      .from('chat_messages')
      .update({ seen: true })
      .eq('project_id', projectId)
      .eq('seen', false)
      .neq('sender_id', user.id);
  } catch {
    // Non-blocking
  }
}

/** Gabungkan beberapa event buka/realtime jadi satu UPDATE. */
export function markChatMessagesSeen(projectId: string): void {
  const existing = seenTimers.get(projectId);
  if (existing) clearTimeout(existing);
  seenTimers.set(
    projectId,
    setTimeout(() => {
      seenTimers.delete(projectId);
      void markChatMessagesSeenNow(projectId);
    }, 400),
  );
}

export interface ProjectExpense {
  id: string;
  projectId: string;
  requestedBy: string;
  expenseType: 'material' | 'labor_wage' | 'operational' | string;
  description: string;
  amount: number;
  receiptPath: string | null;
  status: 'pending' | 'approved' | 'rejected' | string;
  createdAt: string;
}

export async function fetchProjectExpenses(projectId: string): Promise<ProjectExpense[]> {
  try {
    const { data, error } = await supabase
      .from('project_expenses')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: row.project_id as string,
      requestedBy: row.requested_by as string,
      expenseType: (row.expense_type as string) ?? 'operational',
      description: (row.description as string) ?? '',
      amount: Number(row.amount ?? 0),
      receiptPath: (row.receipt_path as string) ?? null,
      status: (row.status as string) ?? 'pending',
      createdAt: row.created_at as string,
    }));
  } catch {
    return [];
  }
}

export async function submitProjectExpense(params: {
  projectId: string;
  expenseType: string;
  description: string;
  amount: number;
  receiptUri?: string | null;
}): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');

    let receiptPath: string | null = null;
    if (params.receiptUri) {
      const bytes = await imageUriToBytes(params.receiptUri);
      receiptPath = `${params.projectId}/${user.id}/struk_${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('expense-receipts')
        .upload(receiptPath, bytes, { contentType: 'image/jpeg' });
      if (upErr) throw upErr;
    }

    const { error } = await supabase.from('project_expenses').insert({
      project_id: params.projectId,
      requested_by: user.id,
      expense_type: params.expenseType,
      description: params.description.trim(),
      amount: Math.round(params.amount),
      receipt_path: receiptPath,
    });
    if (error) throw error;
  } catch (e) {
    const raw =
      e instanceof Error ? e.message : ((e as { message?: string })?.message ?? '');
    throw new Error(raw || friendlyError(e, 'Gagal mengajukan biaya.'));
  }
}

export async function getExpenseReceiptUrl(path: string): Promise<string | null> {
  try {
    const { data } = await supabase.storage
      .from('expense-receipts')
      .createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}
