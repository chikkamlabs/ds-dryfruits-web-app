import { supabase, isSupabaseConfigured } from './supabase';
import type {
  Product,
  StockAdjustment,
  StockAdjustmentFunction,
  StorageLoc,
} from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface StockAdjustmentWithProduct extends StockAdjustment {
  product_name: string;
  product_code: string;
}

export interface CreateStockAdjustmentInput {
  product_id: string;
  location: StorageLoc;
  qty: number;
  function: StockAdjustmentFunction;
  reason?: string | null;
}

export interface ProductStockOption {
  id: string;
  product_id: string;
  name: string;
  retail_quantity: number;
  warehouse_quantity: number;
  barcode: string | null;
}

function getLocalDateStartIso(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

function getLocalDateEndIso(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
}

/**
 * Fetch products for stock adjustment selector
 */
export async function getProductsForAdjustment(): Promise<StoreResponse<ProductStockOption[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('id, product_id, name, retail_quantity, warehouse_quantity, barcode')
      .order('name', { ascending: true });

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as ProductStockOption[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch products';
    return { data: null, error: message };
  }
}

/**
 * Fetch stock adjustments within a date range (YYYY-MM-DD inclusive)
 */
export async function getStockAdjustments(params: {
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<StockAdjustmentWithProduct[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('stock_adjustments')
      .select('*, products ( id, product_id, name )')
      .order('created_at', { ascending: false });

    if (params.fromDate) {
      query = query.gte('created_at', getLocalDateStartIso(params.fromDate));
    }

    if (params.toDate) {
      query = query.lte('created_at', getLocalDateEndIso(params.toDate));
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    const rows = ((data as Array<
      StockAdjustment & { products: { id: string; product_id: string; name: string } | null }
    >) || []).map((row) => ({
      id: row.id,
      product_id: row.product_id,
      location: row.location,
      qty: Number(row.qty) || 0,
      function: row.function,
      reason: row.reason ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
      product_name: row.products?.name || 'Unknown Product',
      product_code: row.products?.product_id || row.product_id,
    }));

    return { data: rows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch stock adjustments';
    return { data: null, error: message };
  }
}

/**
 * Insert one or more stock adjustments into stock_adjustments table and
 * update the corresponding retail_quantity / warehouse_quantity on products table.
 */
export async function createStockAdjustments(
  items: CreateStockAdjustmentInput[]
): Promise<StoreResponse<StockAdjustment[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!items || items.length === 0) {
    return { data: null, error: 'Please add at least one stock adjustment row.' };
  }

  // Validate all rows before touching the database
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const rowNum = i + 1;
    if (!item.product_id || item.product_id.trim() === '') {
      return { data: null, error: `Row ${rowNum}: Please select a product.` };
    }
    if (item.location !== 'retail' && item.location !== 'warehouse') {
      return { data: null, error: `Row ${rowNum}: Invalid location.` };
    }
    if (item.function !== 'add' && item.function !== 'remove') {
      return { data: null, error: `Row ${rowNum}: Invalid function (must be add or remove).` };
    }
    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return { data: null, error: `Row ${rowNum}: Quantity must be greater than 0.` };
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

    const productMap = new Map<string, Pick<Product, 'id' | 'name' | 'product_id' | 'retail_quantity' | 'warehouse_quantity'>>();
    ((productsData as Array<Pick<Product, 'id' | 'name' | 'product_id' | 'retail_quantity' | 'warehouse_quantity'>>) || []).forEach(
      (p) => {
        productMap.set(p.id, p);
      }
    );

    // 2. Calculate final retail/warehouse quantities per product and verify non-negative stock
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
      const delta = item.function === 'add' ? qtyNum : -qtyNum;

      if (item.location === 'retail') {
        const updated = Number((current.retail + delta).toFixed(3));
        if (updated < 0) {
          return {
            data: null,
            error: `Insufficient retail stock for "${product.name}". Available: ${current.retail}, trying to remove: ${qtyNum}.`,
          };
        }
        current.retail = updated;
      } else {
        const updated = Number((current.warehouse + delta).toFixed(3));
        if (updated < 0) {
          return {
            data: null,
            error: `Insufficient warehouse stock for "${product.name}". Available: ${current.warehouse}, trying to remove: ${qtyNum}.`,
          };
        }
        current.warehouse = updated;
      }
    }

    // 3. Insert all rows into stock_adjustments
    const insertPayload = items.map((item) => ({
      product_id: item.product_id,
      location: item.location,
      qty: Number(item.qty),
      function: item.function,
      reason: item.reason && item.reason.trim() !== '' ? item.reason.trim() : null,
    }));

    const { data: insertedData, error: insertError } = await supabase
      .from('stock_adjustments')
      .insert(insertPayload as never)
      .select();

    if (insertError) {
      return { data: null, error: insertError.message };
    }

    const insertedRows = (insertedData as StockAdjustment[]) || [];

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
        // Attempt best-effort rollback of inserted adjustment rows on failure
        const insertedIds = insertedRows.map((r) => r.id).filter(Boolean);
        if (insertedIds.length > 0) {
          await supabase.from('stock_adjustments').delete().in('id', insertedIds);
        }
        return { data: null, error: `Failed to update product stock: ${updateError.message}` };
      }
    }

    return { data: insertedRows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save stock adjustments';
    return { data: null, error: message };
  }
}
