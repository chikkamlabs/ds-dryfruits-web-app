import { supabase, isSupabaseConfigured } from './supabase';
import type {
  Product,
  StorageLoc,
  TransferInv,
  TransferInvStatus,
} from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface TransferInvWithDetails extends TransferInv {
  product_name: string;
  product_code: string;
  staff_name: string | null;
  staff_code: string | null;
}

export interface CreateTransferInvInput {
  product_id: string;
  from_loc: StorageLoc;
  to_loc: StorageLoc;
  qty: number;
  staff_id?: string | null;
  status: TransferInvStatus;
  notes?: string | null;
  date?: string;
}

export interface ProductTransferOption {
  id: string;
  product_id: string;
  name: string;
  retail_quantity: number;
  warehouse_quantity: number;
}

export interface StaffTransferOption {
  id: string;
  staff_id: string;
  name: string;
}

function getLocalTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Fetch products for transfer inventory search & select
 */
export async function getProductsForTransfer(): Promise<StoreResponse<ProductTransferOption[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('id, product_id, name, retail_quantity, warehouse_quantity')
      .order('name', { ascending: true });

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as ProductTransferOption[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch products';
    return { data: null, error: message };
  }
}

/**
 * Fetch staffs for transfer inventory selector
 */
export async function getStaffsForTransfer(): Promise<StoreResponse<StaffTransferOption[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('staffs')
      .select('id, staff_id, name')
      .order('name', { ascending: true });

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as StaffTransferOption[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staffs';
    return { data: null, error: message };
  }
}

/**
 * Fetch inventory transfers within a date range (YYYY-MM-DD inclusive)
 */
export async function getTransfersInv(params: {
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<TransferInvWithDetails[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('transfer_inv')
      .select('*, products ( id, product_id, name ), staffs ( id, staff_id, name )')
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

    const rows = (
      (data as Array<
        TransferInv & {
          products: { id: string; product_id: string; name: string } | null;
          staffs: { id: string; staff_id: string; name: string } | null;
        }
      >) || []
    ).map((row) => ({
      id: row.id,
      product_id: row.product_id,
      qty: Number(row.qty) || 0,
      from_loc: row.from_loc,
      to_loc: row.to_loc,
      staff_id: row.staff_id ?? null,
      status: row.status,
      notes: row.notes ?? null,
      date: row.date,
      created_at: row.created_at,
      updated_at: row.updated_at,
      product_name: row.products?.name || 'Unknown Product',
      product_code: row.products?.product_id || row.product_id,
      staff_name: row.staffs?.name ?? null,
      staff_code: row.staffs?.staff_id ?? null,
    }));

    return { data: rows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch transfers';
    return { data: null, error: message };
  }
}

/**
 * Insert one or more transfer rows into transfer_inv table and update
 * products.retail_quantity (decrease if from_loc = retail, increase if to_loc = retail)
 * and products.warehouse_quantity (decrease if from_loc = warehouse, increase if to_loc = warehouse).
 */
export async function createTransfersInv(
  items: CreateTransferInvInput[]
): Promise<StoreResponse<TransferInv[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!items || items.length === 0) {
    return { data: null, error: 'Please add at least one transfer row.' };
  }

  // Validate all rows before touching the database
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const rowNum = i + 1;

    if (!item.product_id || item.product_id.trim() === '') {
      return { data: null, error: `Row ${rowNum}: Please search and select a product.` };
    }
    if (item.from_loc !== 'retail' && item.from_loc !== 'warehouse') {
      return { data: null, error: `Row ${rowNum}: Invalid From location.` };
    }
    if (item.to_loc !== 'retail' && item.to_loc !== 'warehouse') {
      return { data: null, error: `Row ${rowNum}: Invalid To location.` };
    }
    if (item.from_loc === item.to_loc) {
      return { data: null, error: `Row ${rowNum}: From and To locations must be different.` };
    }
    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return { data: null, error: `Row ${rowNum}: Quantity must be greater than 0.` };
    }
    if (item.status !== 'pending' && item.status !== 'completed') {
      return { data: null, error: `Row ${rowNum}: Invalid status.` };
    }
  }

  try {
    const uniqueProductIds = Array.from(new Set(items.map((item) => item.product_id)));

    // 1. Fetch current quantities for all affected products
    const { data: productsData, error: fetchError } = await supabase
      .from('products')
      .select('id, name, product_id, retail_quantity, warehouse_quantity')
      .in('id', uniqueProductIds);

    if (fetchError) {
      return { data: null, error: fetchError.message };
    }

    const productMap = new Map<
      string,
      Pick<Product, 'id' | 'name' | 'product_id' | 'retail_quantity' | 'warehouse_quantity'>
    >();
    (
      (productsData as Array<
        Pick<Product, 'id' | 'name' | 'product_id' | 'retail_quantity' | 'warehouse_quantity'>
      >) || []
    ).forEach((p) => {
      productMap.set(p.id, p);
    });

    // 2. Accumulate retail/warehouse deltas per product and verify non-negative stock
    const nextQuantities = new Map<string, { retail: number; warehouse: number }>();

    for (const item of items) {
      const product = productMap.get(item.product_id);
      if (!product) {
        return { data: null, error: 'One of the selected products could not be found.' };
      }

      if (!nextQuantities.has(item.product_id)) {
        nextQuantities.set(item.product_id, {
          retail: Number(product.retail_quantity) || 0,
          warehouse: Number(product.warehouse_quantity) || 0,
        });
      }

      const current = nextQuantities.get(item.product_id)!;
      const qtyNum = Number(item.qty);

      if (item.from_loc === 'retail') {
        const updated = Number((current.retail - qtyNum).toFixed(3));
        if (updated < 0) {
          return {
            data: null,
            error: `Insufficient retail stock for "${product.name}". Available: ${current.retail}, trying to transfer: ${qtyNum}.`,
          };
        }
        current.retail = updated;
      } else if (item.from_loc === 'warehouse') {
        const updated = Number((current.warehouse - qtyNum).toFixed(3));
        if (updated < 0) {
          return {
            data: null,
            error: `Insufficient warehouse stock for "${product.name}". Available: ${current.warehouse}, trying to transfer: ${qtyNum}.`,
          };
        }
        current.warehouse = updated;
      }

      if (item.to_loc === 'retail') {
        current.retail = Number((current.retail + qtyNum).toFixed(3));
      } else if (item.to_loc === 'warehouse') {
        current.warehouse = Number((current.warehouse + qtyNum).toFixed(3));
      }
    }

    // 3. Insert all transfer rows into transfer_inv
    const today = getLocalTodayString();
    const insertPayload = items.map((item) => ({
      product_id: item.product_id,
      from_loc: item.from_loc,
      to_loc: item.to_loc,
      qty: Number(item.qty),
      staff_id: item.staff_id && item.staff_id.trim() !== '' ? item.staff_id.trim() : null,
      status: item.status,
      notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
      date: item.date && item.date.trim() !== '' ? item.date.trim() : today,
    }));

    const { data: insertedData, error: insertError } = await supabase
      .from('transfer_inv')
      .insert(insertPayload as never)
      .select();

    if (insertError) {
      return { data: null, error: insertError.message };
    }

    const insertedRows = (insertedData as TransferInv[]) || [];

    // 4. Update each affected product's retail_quantity and warehouse_quantity
    for (const [prodId, qtyState] of nextQuantities.entries()) {
      const { error: updateError } = await supabase
        .from('products')
        .update({
          retail_quantity: qtyState.retail,
          warehouse_quantity: qtyState.warehouse,
        } as never)
        .eq('id', prodId);

      if (updateError) {
        // Attempt best-effort rollback of inserted transfer rows on failure
        const insertedIds = insertedRows.map((r) => r.id).filter(Boolean);
        if (insertedIds.length > 0) {
          await supabase.from('transfer_inv').delete().in('id', insertedIds);
        }
        return { data: null, error: `Failed to update product stock: ${updateError.message}` };
      }
    }

    return { data: insertedRows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save inventory transfers';
    return { data: null, error: message };
  }
}
