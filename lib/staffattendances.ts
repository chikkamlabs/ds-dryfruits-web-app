import { supabase, isSupabaseConfigured } from './supabase';
import type { AttendanceStatus, StaffAttendence } from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface CreateStaffAttendanceInput {
  staff_id: string;
  date: string;
  attendance_status: AttendanceStatus;
  notes?: string | null;
}

function isValidAttendanceStatus(value: string): value is AttendanceStatus {
  return value === 'present' || value === 'halfday' || value === 'absent';
}

/**
 * Fetch attendances for a specific staff member filtered by date range (YYYY-MM-DD inclusive)
 */
export async function getStaffAttendances(params: {
  staffId: string;
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<StaffAttendence[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!params.staffId || !params.staffId.trim()) {
    return { data: null, error: 'Invalid staff ID.' };
  }

  try {
    let query = supabase
      .from('staff_attendences')
      .select('*')
      .eq('staff_id', params.staffId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (params.fromDate) {
      query = query.gte('date', params.fromDate);
    }

    if (params.toDate) {
      query = query.lte('date', params.toDate);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as StaffAttendence[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staff attendances';
    return { data: null, error: message };
  }
}

/**
 * Record a new attendance entry for a staff member
 */
export async function createStaffAttendance(
  input: CreateStaffAttendanceInput
): Promise<StoreResponse<StaffAttendence>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.staff_id || !input.staff_id.trim()) {
    return { data: null, error: 'Invalid staff ID.' };
  }
  if (!input.date || !input.date.trim()) {
    return { data: null, error: 'Please select a date.' };
  }
  if (!isValidAttendanceStatus(input.attendance_status)) {
    return { data: null, error: 'Invalid attendance status.' };
  }

  try {
    const { data, error } = await supabase
      .from('staff_attendences')
      .insert({
        staff_id: input.staff_id.trim(),
        date: input.date.trim(),
        attendance_status: input.attendance_status,
        notes: input.notes && input.notes.trim() !== '' ? input.notes.trim() : null,
      } as never)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    const created = data as StaffAttendence | null;
    if (!created) {
      return { data: null, error: 'Failed to save attendance record.' };
    }

    return { data: created, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save attendance';
    return { data: null, error: message };
  }
}
