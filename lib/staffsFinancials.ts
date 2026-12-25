import { supabase, isSupabaseConfigured } from './supabase';
import type { Staff, StaffSalary, StaffSalaryType } from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface CreateStaffSalaryInput {
  staff_id: string;
  amount: number;
  type: StaffSalaryType;
  date: string;
  notes?: string | null;
}

/**
 * Fetch a single staff member by UUID
 */
export async function getStaffForFinancials(id: string): Promise<StoreResponse<Staff>> {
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
    const message = err instanceof Error ? err.message : 'Failed to fetch staff details';
    return { data: null, error: message };
  }
}

/**
 * Fetch staff salary transactions filtered by date range (YYYY-MM-DD inclusive)
 */
export async function getStaffSalaries(params: {
  staffId: string;
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<StaffSalary[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('staff_salaries')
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

    return { data: (data as StaffSalary[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staff transactions';
    return { data: null, error: message };
  }
}

/**
 * Insert a new transaction into staff_salaries table
 */
export async function createStaffSalary(
  input: CreateStaffSalaryInput
): Promise<StoreResponse<StaffSalary>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.staff_id) {
    return { data: null, error: 'Staff ID is required.' };
  }

  const amountNum = Number(input.amount);
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { data: null, error: 'Please enter a valid amount (0 or greater).' };
  }

  if (input.type !== 'advance' && input.type !== 'salary' && input.type !== 'debt') {
    return { data: null, error: 'Please select a valid transaction type.' };
  }

  if (!input.date) {
    return { data: null, error: 'Date is required.' };
  }

  try {
    const payload = {
      staff_id: input.staff_id,
      amount: amountNum,
      type: input.type,
      date: input.date,
      notes: input.notes && input.notes.trim() !== '' ? input.notes.trim() : null,
    };

    const { data, error } = await supabase
      .from('staff_salaries')
      .insert(payload as never)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as StaffSalary, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add staff transaction';
    return { data: null, error: message };
  }
}
