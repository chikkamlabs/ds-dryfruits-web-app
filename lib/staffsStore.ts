import { supabase, isSupabaseConfigured } from './supabase';
import type { Staff } from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface CreateStaffInput {
  staff_id: string;
  name: string;
  mobile?: string | null;
  pass_code?: string | null;
  base_salary?: number;
  address?: string | null;
}

export interface UpdateStaffInput {
  staff_id?: string;
  name?: string;
  mobile?: string | null;
  pass_code?: string | null;
  base_salary?: number;
  address?: string | null;
}

/**
 * Generate a random staff_id in the format "staff_<3 digits>" (e.g. staff_482)
 */
export function generateStaffId(): string {
  const num = Math.floor(100 + Math.random() * 900);
  return `staff_${num}`;
}

/**
 * Fetch all staffs from Supabase staffs table
 */
export async function getStaffs(): Promise<StoreResponse<Staff[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('staffs')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as Staff[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staffs';
    return { data: null, error: message };
  }
}

/**
 * Fetch a single staff record by UUID
 */
export async function getStaffById(id: string): Promise<StoreResponse<Staff>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('staffs')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Staff, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staff';
    return { data: null, error: message };
  }
}

/**
 * Create a new staff record in Supabase staffs table
 */
export async function createStaff(input: CreateStaffInput): Promise<StoreResponse<Staff>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  const trimmedName = input.name?.trim();
  const trimmedStaffId = input.staff_id?.trim();

  if (!trimmedName) {
    return { data: null, error: 'Staff name is required.' };
  }

  if (!trimmedStaffId) {
    return { data: null, error: 'Staff ID is required.' };
  }

  const salaryNum = Number(input.base_salary ?? 0);
  if (!Number.isFinite(salaryNum) || salaryNum < 0) {
    return { data: null, error: 'Base salary must be 0 or greater.' };
  }

  try {
    const payload = {
      staff_id: trimmedStaffId,
      name: trimmedName,
      mobile: input.mobile && input.mobile.trim() !== '' ? input.mobile.trim() : null,
      pass_code: input.pass_code && input.pass_code.trim() !== '' ? input.pass_code.trim() : null,
      base_salary: salaryNum,
      address: input.address && input.address.trim() !== '' ? input.address.trim() : null,
    };

    const { data, error } = await supabase
      .from('staffs')
      .insert(payload as never)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Staff, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create staff';
    return { data: null, error: message };
  }
}

/**
 * Update an existing staff record in Supabase staffs table
 */
export async function updateStaff(
  id: string,
  input: UpdateStaffInput
): Promise<StoreResponse<Staff>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const payload: Record<string, unknown> = {};

    if (input.staff_id !== undefined) {
      const trimmedStaffId = input.staff_id.trim();
      if (!trimmedStaffId) {
        return { data: null, error: 'Staff ID is required.' };
      }
      payload.staff_id = trimmedStaffId;
    }

    if (input.name !== undefined) {
      const trimmedName = input.name.trim();
      if (!trimmedName) {
        return { data: null, error: 'Staff name is required.' };
      }
      payload.name = trimmedName;
    }

    if (input.mobile !== undefined) {
      payload.mobile = input.mobile && input.mobile.trim() !== '' ? input.mobile.trim() : null;
    }

    if (input.pass_code !== undefined) {
      payload.pass_code =
        input.pass_code && input.pass_code.trim() !== '' ? input.pass_code.trim() : null;
    }

    if (input.base_salary !== undefined) {
      const salaryNum = Number(input.base_salary);
      if (!Number.isFinite(salaryNum) || salaryNum < 0) {
        return { data: null, error: 'Base salary must be 0 or greater.' };
      }
      payload.base_salary = salaryNum;
    }

    if (input.address !== undefined) {
      payload.address =
        input.address && input.address.trim() !== '' ? input.address.trim() : null;
    }

    const { data, error } = await supabase
      .from('staffs')
      .update(payload as never)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Staff, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update staff';
    return { data: null, error: message };
  }
}
