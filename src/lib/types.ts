export type UserRole = 'client' | 'mandor' | 'admin';

export type ProjectStatus =
  | 'pending_survey'
  | 'negotiating'
  | 'awaiting_dp'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  pending_survey: 'Menunggu Survei',
  negotiating: 'Negosiasi RAB',
  awaiting_dp: 'Menunggu DP',
  in_progress: 'Sedang Berjalan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export interface Project {
  id: string;
  clientId: string;
  surveyorId: string | null;
  mandorId: string | null;
  title: string;
  category: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  status: ProjectStatus;
  createdAt: string;
  photoPaths: string[];
  warrantyEndDate: string | null;
}

export function projectFromJson(json: Record<string, unknown>): Project {
  return {
    id: json.id as string,
    clientId: json.client_id as string,
    surveyorId: (json.surveyor_id as string) ?? null,
    mandorId: (json.mandor_id as string) ?? null,
    title: json.title as string,
    category: json.category as string,
    description: json.description as string,
    address: json.address as string,
    latitude: Number(json.latitude),
    longitude: Number(json.longitude),
    status: (json.status as ProjectStatus) ?? 'pending_survey',
    createdAt: json.created_at as string,
    photoPaths: ((json.photo_paths as unknown[]) ?? []).map(String),
    warrantyEndDate: (json.warranty_end_date as string) ?? null,
  };
}

export interface RabItemInput {
  division?: string;
  description: string;
  spec?: string;
  costType?: 'material' | 'upah' | 'borongan';
  volume: number;
  unit: string;
  unitPrice: number;
}

export interface DailyLog {
  id: string;
  projectId: string;
  mandorId: string | null;
  notes: string;
  progressPercent: number;
  photoPaths: string[];
  createdAt: string;
}

export function dailyLogFromJson(json: Record<string, unknown>): DailyLog {
  return {
    id: json.id as string,
    projectId: json.project_id as string,
    mandorId: (json.mandor_id as string) ?? null,
    notes: (json.notes as string) ?? '',
    progressPercent: Number(json.progress_percent ?? 0),
    photoPaths: ((json.photo_paths as unknown[]) ?? []).map(String),
    createdAt: json.created_at as string,
  };
}
