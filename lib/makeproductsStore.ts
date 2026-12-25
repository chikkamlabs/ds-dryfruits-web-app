import { supabase, isSupabaseConfigured } from './supabase';
import type {
  FromMakeProduct,
  MakeProduct,
  MakeProductsStatus,
  Product,
  StorageLoc,
  ToMakeProduct,
} from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface ProductMakeOption {
  id: string;
  product_id: string;
  name: string;
  retail_quantity: number;
  warehouse_quantity: number;
}

export interface StaffMakeOption {
  id: string;
  staff_id: string;
  name: string;
}

export interface MakeProductWithStaff extends MakeProduct {
  staff_name: string | null;
  staff_code: string | null;
}

export interface FromMakeProductWithProduct extends FromMakeProduct {
  product_name: string;
  product_code: string;
}

export interface ToMakeProductWithProduct extends ToMakeProduct {
  product_name: string;
  product_code: string;
}

export interface MakeProductDetail {
  make_product: MakeProductWithStaff;
  from_items: FromMakeProductWithProduct[];
  to_items: ToMakeProductWithProduct[];
}

export interface FromMakeItemInput {
  id?: string;
  product_id: string;
  from_loc: StorageLoc;
  qty: number;
  status: MakeProductsStatus;
  notes?: string | null;
}

export interface ToMakeItemInput {
  id?: string;
  product_id: string;
  to_loc: StorageLoc;
  qty: number;
  status: MakeProductsStatus;
  notes?: string | null;
}

export interface CreateMakeProductInput {
  staff_id?: string | null;
  status: MakeProductsStatus;
  date: string;
  notes?: string | null;
  from_items: FromMakeItemInput[];
  to_items: ToMakeItemInput[];
}

export interface UpdateMakeProductInput {
  id: string;
  staff_id?: string | null;
  status: MakeProductsStatus;
  date: string;
  notes?: string | null;
  from_items: FromMakeItemInput[];
  to_items: ToMakeItemInput[];
}

type ProductStockSnapshot = Pick<
  Product,
  'id' | 'name' | 'product_id' | 'retail_quantity' | 'warehouse_quantity'
>;

function isValidStatus(value: string): value is MakeProductsStatus {
  return value === 'pending' || value === 'completed';
}

function isValidLoc(value: string): value is StorageLoc {
  return value === 'retail' || value === 'warehouse';
}

function validateMakeItems(
  fromItems: FromMakeItemInput[],
  toItems: ToMakeItemInput[]
): string | null {
  for (let i = 0; i < fromItems.length; i++) {
    const item = fromItems[i];
    const rowNum = i + 1;
    if (!item.product_id || item.product_id.trim() === '') {
      return `From Products row ${rowNum}: Please select a product.`;
    }
    if (!isValidLoc(item.from_loc)) {
      return `From Products row ${rowNum}: Invalid location.`;
    }
    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return `From Products row ${rowNum}: Quantity must be greater than 0.`;
    }
    if (!isValidStatus(item.status)) {
      return `From Products row ${rowNum}: Invalid status.`;
    }
  }

  for (let i = 0; i < toItems.length; i++) {
    const item = toItems[i];
    const rowNum = i + 1;
    if (!item.product_id || item.product_id.trim() === '') {
      return `To Products row ${rowNum}: Please select a product.`;
    }
    if (!isValidLoc(item.to_loc)) {
      return `To Products row ${rowNum}: Invalid location.`;
    }
    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return `To Products row ${rowNum}: Quantity must be greater than 0.`;
    }
    if (!isValidStatus(item.status)) {
      return `To Products row ${rowNum}: Invalid status.`;
    }
  }

  return null;
}

/**
 * Computes net retail/warehouse stock changes for completed from/to items
 * and validates that no product ends up with negative stock.
 */
async function computeAndValidateStockUpdates(
  completedFromItems: Array<{ product_id: string; from_loc: StorageLoc; qty: number }>,
  completedToItems: Array<{ product_id: string; to_loc: StorageLoc; qty: number }>
): Promise<{
  prevQuantities: Map<string, { retail: number; warehouse: number }>;
  nextQuantities: Map<string, { retail: number; warehouse: number }>;
  error: string | null;
}> {
  const prevQuantities = new Map<string, { retail: number; warehouse: number }>();
  const nextQuantities = new Map<string, { retail: number; warehouse: number }>();

  const affectedProductIds = Array.from(
    new Set([
      ...completedFromItems.map((item) => item.product_id),
      ...completedToItems.map((item) => item.product_id),
    ])
  );

  if (affectedProductIds.length === 0) {
    return { prevQuantities, nextQuantities, error: null };
  }

  const { data: productsData, error: fetchError } = await supabase
    .from('products')
    .select('id, name, product_id, retail_quantity, warehouse_quantity')
    .in('id', affectedProductIds);

  if (fetchError) {
    return { prevQuantities, nextQuantities, error: fetchError.message };
  }

  const productMap = new Map<string, ProductStockSnapshot>();
  ((productsData as ProductStockSnapshot[]) || []).forEach((p) => {
    productMap.set(p.id, p);
    const snap = {
      retail: Number(p.retail_quantity) || 0,
      warehouse: Number(p.warehouse_quantity) || 0,
    };
    prevQuantities.set(p.id, { ...snap });
    nextQuantities.set(p.id, { ...snap });
  });

  // Apply completed FROM items (decrease)
  for (const item of completedFromItems) {
    const product = productMap.get(item.product_id);
    const state = nextQuantities.get(item.product_id);
    if (!product || !state) {
      return {
        prevQuantities,
        nextQuantities,
        error: 'One of the selected From products could not be found.',
      };
    }

    const qtyNum = Number(item.qty);
    if (item.from_loc === 'retail') {
      state.retail = Number((state.retail - qtyNum).toFixed(3));
    } else {
      state.warehouse = Number((state.warehouse - qtyNum).toFixed(3));
    }
  }

  // Apply completed TO items (increase)
  for (const item of completedToItems) {
    const product = productMap.get(item.product_id);
    const state = nextQuantities.get(item.product_id);
    if (!product || !state) {
      return {
        prevQuantities,
        nextQuantities,
        error: 'One of the selected To products could not be found.',
      };
    }

    const qtyNum = Number(item.qty);
    if (item.to_loc === 'retail') {
      state.retail = Number((state.retail + qtyNum).toFixed(3));
    } else {
      state.warehouse = Number((state.warehouse + qtyNum).toFixed(3));
    }
  }

  // Validate non-negative final quantities
  for (const [prodId, state] of nextQuantities.entries()) {
    const product = productMap.get(prodId)!;
    const prev = prevQuantities.get(prodId)!;
    if (state.retail < 0) {
      return {
        prevQuantities,
        nextQuantities,
        error: `Insufficient retail stock for "${product.name}". Available: ${prev.retail}, resulting: ${state.retail}.`,
      };
    }
    if (state.warehouse < 0) {
      return {
        prevQuantities,
        nextQuantities,
        error: `Insufficient warehouse stock for "${product.name}". Available: ${prev.warehouse}, resulting: ${state.warehouse}.`,
      };
    }
  }

  return { prevQuantities, nextQuantities, error: null };
}

/**
 * Fetch products for make products selector
 */
export async function getProductsForMake(): Promise<StoreResponse<ProductMakeOption[]>> {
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

    return { data: (data as ProductMakeOption[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch products';
    return { data: null, error: message };
  }
}

/**
 * Fetch staffs for make products selector
 */
export async function getStaffsForMake(): Promise<StoreResponse<StaffMakeOption[]>> {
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

    return { data: (data as StaffMakeOption[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staffs';
    return { data: null, error: message };
  }
}

/**
 * Fetch make_products records within a date range (YYYY-MM-DD inclusive)
 */
export async function getMakeProducts(params: {
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<MakeProductWithStaff[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('make_products')
      .select('*, staffs ( id, staff_id, name )')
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
        MakeProduct & {
          staffs: { id: string; staff_id: string; name: string } | null;
        }
      >) || []
    ).map((row) => ({
      id: row.id,
      staff_id: row.staff_id ?? null,
      status: row.status,
      date: row.date,
      notes: row.notes ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
      staff_name: row.staffs?.name ?? null,
      staff_code: row.staffs?.staff_id ?? null,
    }));

    return { data: rows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch make products';
    return { data: null, error: message };
  }
}

/**
 * Fetch a single make_products record along with its from_make_products and to_make_products items
 */
export async function getMakeProductById(
  id: string
): Promise<StoreResponse<MakeProductDetail>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!id || id.trim() === '') {
    return { data: null, error: 'Invalid make product ID.' };
  }

  try {
    const [makeRes, fromRes, toRes] = await Promise.all([
      supabase
        .from('make_products')
        .select('*, staffs ( id, staff_id, name )')
        .eq('id', id)
        .single(),
      supabase
        .from('from_make_products')
        .select('*, products ( id, product_id, name )')
        .eq('make_products_id', id)
        .order('created_at', { ascending: true }),
      supabase
        .from('to_make_products')
        .select('*, products ( id, product_id, name )')
        .eq('make_products_id', id)
        .order('created_at', { ascending: true }),
    ]);

    if (makeRes.error) {
      return { data: null, error: makeRes.error.message };
    }
    if (fromRes.error) {
      return { data: null, error: fromRes.error.message };
    }
    if (toRes.error) {
      return { data: null, error: toRes.error.message };
    }

    const rawMake = makeRes.data as MakeProduct & {
      staffs: { id: string; staff_id: string; name: string } | null;
    };

    const rawFrom = (fromRes.data as Array<
      FromMakeProduct & {
        products: { id: string; product_id: string; name: string } | null;
      }
    >) || [];

    const rawTo = (toRes.data as Array<
      ToMakeProduct & {
        products: { id: string; product_id: string; name: string } | null;
      }
    >) || [];

    const detail: MakeProductDetail = {
      make_product: {
        id: rawMake.id,
        staff_id: rawMake.staff_id ?? null,
        status: rawMake.status,
        date: rawMake.date,
        notes: rawMake.notes ?? null,
        created_at: rawMake.created_at,
        updated_at: rawMake.updated_at,
        staff_name: rawMake.staffs?.name ?? null,
        staff_code: rawMake.staffs?.staff_id ?? null,
      },
      from_items: rawFrom.map((row) => ({
        id: row.id,
        make_products_id: row.make_products_id,
        product_id: row.product_id,
        from_loc: row.from_loc,
        qty: Number(row.qty) || 0,
        status: row.status,
        notes: row.notes ?? null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        product_name: row.products?.name || 'Unknown Product',
        product_code: row.products?.product_id || row.product_id,
      })),
      to_items: rawTo.map((row) => ({
        id: row.id,
        make_products_id: row.make_products_id,
        product_id: row.product_id,
        to_loc: row.to_loc,
        qty: Number(row.qty) || 0,
        status: row.status,
        notes: row.notes ?? null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        product_name: row.products?.name || 'Unknown Product',
        product_code: row.products?.product_id || row.product_id,
      })),
    };

    return { data: detail, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load make product details';
    return { data: null, error: message };
  }
}

/**
 * Create a make_products record with multiple from_make_products and to_make_products rows.
 * For items with status === 'completed':
 *   - from_make_products decreases retail_quantity (retail) or warehouse_quantity (warehouse)
 *   - to_make_products increases retail_quantity (retail) or warehouse_quantity (warehouse)
 */
export async function createMakeProduct(
  input: CreateMakeProductInput
): Promise<StoreResponse<MakeProduct>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.date || input.date.trim() === '') {
    return { data: null, error: 'Please select a date.' };
  }
  if (!isValidStatus(input.status)) {
    return { data: null, error: 'Invalid make product status.' };
  }
  if (input.from_items.length === 0 && input.to_items.length === 0) {
    return { data: null, error: 'Please add at least one From product or To product.' };
  }

  const itemValidationError = validateMakeItems(input.from_items, input.to_items);
  if (itemValidationError) {
    return { data: null, error: itemValidationError };
  }

  try {
    const completedFrom = input.from_items.filter((i) => i.status === 'completed');
    const completedTo = input.to_items.filter((i) => i.status === 'completed');

    const { prevQuantities, nextQuantities, error: stockValidationError } =
      await computeAndValidateStockUpdates(completedFrom, completedTo);

    if (stockValidationError) {
      return { data: null, error: stockValidationError };
    }

    // 1. Insert parent make_products row
    const { data: makeData, error: makeError } = await supabase
      .from('make_products')
      .insert({
        staff_id: input.staff_id && input.staff_id.trim() !== '' ? input.staff_id.trim() : null,
        status: input.status,
        date: input.date.trim(),
        notes: input.notes && input.notes.trim() !== '' ? input.notes.trim() : null,
      } as never)
      .select()
      .single();

    if (makeError || !makeData) {
      return { data: null, error: makeError?.message || 'Failed to create make product.' };
    }

    const createdMake = makeData as MakeProduct;

    // 2. Insert from_make_products rows
    if (input.from_items.length > 0) {
      const fromPayload = input.from_items.map((item) => ({
        make_products_id: createdMake.id,
        product_id: item.product_id,
        from_loc: item.from_loc,
        qty: Number(item.qty),
        status: item.status,
        notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
      }));

      const { error: fromError } = await supabase
        .from('from_make_products')
        .insert(fromPayload as never);

      if (fromError) {
        await supabase.from('make_products').delete().eq('id', createdMake.id);
        return { data: null, error: `Failed to save From products: ${fromError.message}` };
      }
    }

    // 3. Insert to_make_products rows
    if (input.to_items.length > 0) {
      const toPayload = input.to_items.map((item) => ({
        make_products_id: createdMake.id,
        product_id: item.product_id,
        to_loc: item.to_loc,
        qty: Number(item.qty),
        status: item.status,
        notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
      }));

      const { error: toError } = await supabase
        .from('to_make_products')
        .insert(toPayload as never);

      if (toError) {
        await supabase.from('make_products').delete().eq('id', createdMake.id);
        return { data: null, error: `Failed to save To products: ${toError.message}` };
      }
    }

    // 4. Apply product stock updates for completed rows
    const updatedProductIds: string[] = [];
    for (const [prodId, qtyState] of nextQuantities.entries()) {
      const prevState = prevQuantities.get(prodId)!;
      if (
        prevState.retail === qtyState.retail &&
        prevState.warehouse === qtyState.warehouse
      ) {
        continue;
      }

      const { error: updateError } = await supabase
        .from('products')
        .update({
          retail_quantity: qtyState.retail,
          warehouse_quantity: qtyState.warehouse,
        } as never)
        .eq('id', prodId);

      if (updateError) {
        // Best-effort rollback of already-updated product quantities and created batch
        for (const revertedId of updatedProductIds) {
          const orig = prevQuantities.get(revertedId);
          if (orig) {
            await supabase
              .from('products')
              .update({
                retail_quantity: orig.retail,
                warehouse_quantity: orig.warehouse,
              } as never)
              .eq('id', revertedId);
          }
        }
        await supabase.from('make_products').delete().eq('id', createdMake.id);
        return { data: null, error: `Failed to update product stock: ${updateError.message}` };
      }

      updatedProductIds.push(prodId);
    }

    return { data: createdMake, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create make product';
    return { data: null, error: message };
  }
}

/**
 * Update a make_products batch and its pending from_make_products / to_make_products rows.
 * Existing completed records are locked and never double-apply stock.
 * Any row newly added as 'completed' or transitioned from 'pending' -> 'completed'
 * applies stock deduction (from) / addition (to).
 */
export async function updateMakeProduct(
  input: UpdateMakeProductInput
): Promise<StoreResponse<MakeProduct>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.id || input.id.trim() === '') {
    return { data: null, error: 'Invalid make product ID.' };
  }
  if (!input.date || input.date.trim() === '') {
    return { data: null, error: 'Please select a date.' };
  }
  if (!isValidStatus(input.status)) {
    return { data: null, error: 'Invalid make product status.' };
  }

  const itemValidationError = validateMakeItems(input.from_items, input.to_items);
  if (itemValidationError) {
    return { data: null, error: itemValidationError };
  }

  try {
    // 1. Load existing database state
    const [existingMakeRes, existingFromRes, existingToRes] = await Promise.all([
      supabase.from('make_products').select('*').eq('id', input.id).single(),
      supabase.from('from_make_products').select('*').eq('make_products_id', input.id),
      supabase.from('to_make_products').select('*').eq('make_products_id', input.id),
    ]);

    if (existingMakeRes.error) {
      return {
        data: null,
        error: existingMakeRes.error.message || 'Make product record not found.',
      };
    }
    const existingMake = existingMakeRes.data as MakeProduct | null;
    if (!existingMake) {
      return {
        data: null,
        error: 'Make product record not found.',
      };
    }
    if (existingFromRes.error) {
      return { data: null, error: existingFromRes.error.message };
    }
    if (existingToRes.error) {
      return { data: null, error: existingToRes.error.message };
    }

    const existingFromList = (existingFromRes.data as FromMakeProduct[]) || [];
    const existingToList = (existingToRes.data as ToMakeProduct[]) || [];

    const existingFromMap = new Map<string, FromMakeProduct>();
    existingFromList.forEach((row) => existingFromMap.set(row.id, row));

    const existingToMap = new Map<string, ToMakeProduct>();
    existingToList.forEach((row) => existingToMap.set(row.id, row));

    const canEditHeader = existingMake.status === 'pending';

    // Identify items that need stock changes (new completed OR pending -> completed)
    const fromToInsert: FromMakeItemInput[] = [];
    const fromToUpdate: Array<{ id: string; item: FromMakeItemInput }> = [];
    const keptPendingFromIds = new Set<string>();
    const newlyCompletedFrom: Array<{ product_id: string; from_loc: StorageLoc; qty: number }> = [];

    for (const item of input.from_items) {
      if (!item.id) {
        if (!canEditHeader) continue;
        fromToInsert.push(item);
        if (item.status === 'completed') {
          newlyCompletedFrom.push(item);
        }
        continue;
      }

      const existing = existingFromMap.get(item.id);
      if (!existing) continue;

      // Already completed items are immutable and never re-apply stock
      if (existing.status === 'completed') {
        continue;
      }

      keptPendingFromIds.add(existing.id);
      fromToUpdate.push({ id: existing.id, item });
      if (item.status === 'completed') {
        newlyCompletedFrom.push(item);
      }
    }

    const fromIdsToDelete = canEditHeader
      ? existingFromList
          .filter((row) => row.status === 'pending' && !keptPendingFromIds.has(row.id))
          .map((row) => row.id)
      : [];

    const toToInsert: ToMakeItemInput[] = [];
    const toToUpdate: Array<{ id: string; item: ToMakeItemInput }> = [];
    const keptPendingToIds = new Set<string>();
    const newlyCompletedTo: Array<{ product_id: string; to_loc: StorageLoc; qty: number }> = [];

    for (const item of input.to_items) {
      if (!item.id) {
        if (!canEditHeader) continue;
        toToInsert.push(item);
        if (item.status === 'completed') {
          newlyCompletedTo.push(item);
        }
        continue;
      }

      const existing = existingToMap.get(item.id);
      if (!existing) continue;

      // Already completed items are immutable and never re-apply stock
      if (existing.status === 'completed') {
        continue;
      }

      keptPendingToIds.add(existing.id);
      toToUpdate.push({ id: existing.id, item });
      if (item.status === 'completed') {
        newlyCompletedTo.push(item);
      }
    }

    const toIdsToDelete = canEditHeader
      ? existingToList
          .filter((row) => row.status === 'pending' && !keptPendingToIds.has(row.id))
          .map((row) => row.id)
      : [];

    // 2. Validate stock for newly completed items BEFORE making any writes
    const { prevQuantities, nextQuantities, error: stockValidationError } =
      await computeAndValidateStockUpdates(newlyCompletedFrom, newlyCompletedTo);

    if (stockValidationError) {
      return { data: null, error: stockValidationError };
    }

    // 3. Apply product stock updates first for newly completed items so failure leaves rows pending
    const updatedProductIds: string[] = [];
    for (const [prodId, qtyState] of nextQuantities.entries()) {
      const prevState = prevQuantities.get(prodId)!;
      if (
        prevState.retail === qtyState.retail &&
        prevState.warehouse === qtyState.warehouse
      ) {
        continue;
      }

      const { error: stockUpdateError } = await supabase
        .from('products')
        .update({
          retail_quantity: qtyState.retail,
          warehouse_quantity: qtyState.warehouse,
        } as never)
        .eq('id', prodId);

      if (stockUpdateError) {
        for (const revertedId of updatedProductIds) {
          const orig = prevQuantities.get(revertedId);
          if (orig) {
            await supabase
              .from('products')
              .update({
                retail_quantity: orig.retail,
                warehouse_quantity: orig.warehouse,
              } as never)
              .eq('id', revertedId);
          }
        }
        return { data: null, error: `Failed to update product stock: ${stockUpdateError.message}` };
      }
      updatedProductIds.push(prodId);
    }

    const rollbackProductStock = async () => {
      for (const revertedId of updatedProductIds) {
        const orig = prevQuantities.get(revertedId);
        if (orig) {
          await supabase
            .from('products')
            .update({
              retail_quantity: orig.retail,
              warehouse_quantity: orig.warehouse,
            } as never)
            .eq('id', revertedId);
        }
      }
    };

    // 4. Delete removed pending items
    if (fromIdsToDelete.length > 0) {
      const { error } = await supabase
        .from('from_make_products')
        .delete()
        .in('id', fromIdsToDelete);
      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to remove From products: ${error.message}` };
      }
    }

    if (toIdsToDelete.length > 0) {
      const { error } = await supabase
        .from('to_make_products')
        .delete()
        .in('id', toIdsToDelete);
      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to remove To products: ${error.message}` };
      }
    }

    // 5. Update existing pending items
    for (const entry of fromToUpdate) {
      const { error } = await supabase
        .from('from_make_products')
        .update({
          product_id: entry.item.product_id,
          from_loc: entry.item.from_loc,
          qty: Number(entry.item.qty),
          status: entry.item.status,
          notes:
            entry.item.notes && entry.item.notes.trim() !== ''
              ? entry.item.notes.trim()
              : null,
        } as never)
        .eq('id', entry.id);

      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to update From product: ${error.message}` };
      }
    }

    for (const entry of toToUpdate) {
      const { error } = await supabase
        .from('to_make_products')
        .update({
          product_id: entry.item.product_id,
          to_loc: entry.item.to_loc,
          qty: Number(entry.item.qty),
          status: entry.item.status,
          notes:
            entry.item.notes && entry.item.notes.trim() !== ''
              ? entry.item.notes.trim()
              : null,
        } as never)
        .eq('id', entry.id);

      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to update To product: ${error.message}` };
      }
    }

    // 6. Insert new items
    if (fromToInsert.length > 0) {
      const { error } = await supabase.from('from_make_products').insert(
        fromToInsert.map((item) => ({
          make_products_id: input.id,
          product_id: item.product_id,
          from_loc: item.from_loc,
          qty: Number(item.qty),
          status: item.status,
          notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
        })) as never
      );
      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to add From products: ${error.message}` };
      }
    }

    if (toToInsert.length > 0) {
      const { error } = await supabase.from('to_make_products').insert(
        toToInsert.map((item) => ({
          make_products_id: input.id,
          product_id: item.product_id,
          to_loc: item.to_loc,
          qty: Number(item.qty),
          status: item.status,
          notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
        })) as never
      );
      if (error) {
        await rollbackProductStock();
        return { data: null, error: `Failed to add To products: ${error.message}` };
      }
    }

    // 7. Update make_products header if it was pending
    let finalMake = existingMake;
    if (canEditHeader) {
      const { data: updatedMakeData, error: makeUpdateError } = await supabase
        .from('make_products')
        .update({
          staff_id:
            input.staff_id && input.staff_id.trim() !== ''
              ? input.staff_id.trim()
              : null,
          status: input.status,
          date: input.date.trim(),
          notes:
            input.notes && input.notes.trim() !== '' ? input.notes.trim() : null,
        } as never)
        .eq('id', input.id)
        .select()
        .single();

      if (makeUpdateError || !updatedMakeData) {
        await rollbackProductStock();
        return {
          data: null,
          error: makeUpdateError?.message || 'Failed to update make product.',
        };
      }

      finalMake = updatedMakeData as MakeProduct;
    }

    return { data: finalMake, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update make product';
    return { data: null, error: message };
  }
}
