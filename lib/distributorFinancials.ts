import { supabase, isSupabaseConfigured } from './supabase';
import type {
  Distributor,
  DistributorTransaction,
  TransactionCalculation,
} from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface CreateDistributorTransactionInput {
  distributor_id: string;
  amount: number;
  trans_function: TransactionCalculation;
  date: string;
  notes?: string | null;
}

/**
 * Fetch a single distributor including balance_amount by UUID
 */
export async function getDistributorForFinancials(
  id: string
): Promise<StoreResponse<Distributor>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('distributors')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Distributor, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch distributor details';
    return { data: null, error: message };
  }
}

/**
 * Fetch distributor transactions filtered by date range (YYYY-MM-DD inclusive)
 */
export async function getDistributorTransactions(params: {
  distributorId: string;
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<DistributorTransaction[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('distributor_transactions')
      .select('*')
      .eq('distributor_id', params.distributorId)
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

    return { data: (data as DistributorTransaction[]) || [], error: null };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to fetch distributor transactions';
    return { data: null, error: message };
  }
}

/**
 * Insert a new transaction into distributor_transactions with updated balance
 * and update distributors.balance_amount accordingly:
 *   sum      -> balance_amount + amount
 *   subtract -> balance_amount - amount
 */
export async function createDistributorTransaction(
  input: CreateDistributorTransactionInput
): Promise<StoreResponse<{ transaction: DistributorTransaction; balance_amount: number }>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.distributor_id) {
    return { data: null, error: 'Distributor ID is required.' };
  }

  const amountNum = Number(input.amount);
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { data: null, error: 'Please enter a valid amount (0 or greater).' };
  }

  if (input.trans_function !== 'sum' && input.trans_function !== 'subtract') {
    return { data: null, error: 'Please select a valid transaction type (sum or subtract).' };
  }

  if (!input.date) {
    return { data: null, error: 'Date is required.' };
  }

  try {
    // 1. Fetch current distributor balance_amount
    const { data: distData, error: fetchError } = await supabase
      .from('distributors')
      .select('id, balance_amount')
      .eq('id', input.distributor_id)
      .single();

    if (fetchError || !distData) {
      return { data: null, error: fetchError?.message || 'Distributor not found.' };
    }

    const currentBalance = Number((distData as { balance_amount?: number }).balance_amount) || 0;
    const newBalance = Number(
      (input.trans_function === 'sum'
        ? currentBalance + amountNum
        : currentBalance - amountNum
      ).toFixed(2)
    );

    // 2. Insert into distributor_transactions with updated balance
    const insertPayload = {
      distributor_id: input.distributor_id,
      amount: amountNum,
      trans_function: input.trans_function,
      balance: newBalance,
      date: input.date,
      notes: input.notes && input.notes.trim() !== '' ? input.notes.trim() : null,
    };

    const { data: insertedData, error: insertError } = await supabase
      .from('distributor_transactions')
      .insert(insertPayload as never)
      .select()
      .single();

    if (insertError) {
      return { data: null, error: insertError.message };
    }

    const transaction = insertedData as DistributorTransaction;

    // 3. Update distributors.balance_amount
    const { error: updateError } = await supabase
      .from('distributors')
      .update({ balance_amount: newBalance } as never)
      .eq('id', input.distributor_id);

    if (updateError) {
      // Best-effort rollback of inserted transaction row
      await supabase.from('distributor_transactions').delete().eq('id', transaction.id);
      return {
        data: null,
        error: `Failed to update distributor balance: ${updateError.message}`,
      };
    }

    return {
      data: { transaction, balance_amount: newBalance },
      error: null,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to save distributor transaction';
    return { data: null, error: message };
  }
}
