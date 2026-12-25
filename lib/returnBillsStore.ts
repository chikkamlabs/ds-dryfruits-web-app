import { supabase, isSupabaseConfigured } from './supabase';
import type {
  ExpensePaymentMode,
  Product,
  ReturnBill,
  ReturnBillStatus,
  ReturnItem,
  ReturnItemStatus,
} from './types';

export interface StoreResponse<T> {
  data: T | null;
  error: string | null;
}

export interface BillItemLookup {
  id: string;
  bill_id: string;
  product_id: string;
  product_name: string;
  product_code: string;
  quantity: number;
  mrp: number;
  discount: number;
  selling_price: number;
  row_total: number;
  retail_quantity: number;
}

export interface BillLookupResult {
  id: string;
  bill_id: string;
  subtotal: number;
  discount: number;
  total: number;
  status: string;
  created_at: string;
  items: BillItemLookup[];
}

export interface ReturnBillWithBill extends ReturnBill {
  bill_code: string;
  bill_total: number;
}

export interface ReturnItemWithDetails extends ReturnItem {
  product_id: string;
  product_name: string;
  product_code: string;
  original_qty: number;
  original_selling_price: number;
  retail_quantity: number;
}

export interface ReturnBillDetail {
  return_bill: ReturnBillWithBill;
  items: ReturnItemWithDetails[];
  bill_items: BillItemLookup[];
}

export interface ReturnItemInput {
  o_bill_item_id: string;
  qty: number;
  amount: number;
  item_status: ReturnItemStatus;
  notes?: string | null;
}

export interface CreateReturnBillInput {
  o_bill_id: string;
  date: string;
  status: ReturnBillStatus;
  notes?: string | null;
  payment_mode?: ExpensePaymentMode;
  items: ReturnItemInput[];
}

export interface UpdateReturnBillInput {
  id: string;
  date: string;
  status: ReturnBillStatus;
  notes?: string | null;
  payment_mode?: ExpensePaymentMode;
  items: ReturnItemInput[];
}

function isValidReturnStatus(value: string): value is ReturnBillStatus {
  return value === 'draft' || value === 'completed';
}

function isValidItemStatus(value: string): value is ReturnItemStatus {
  return value === 'saleable' || value === 'damage' || value === 'repair';
}

function isValidExpensePaymentMode(value: string | undefined): value is ExpensePaymentMode {
  return value === 'cash' || value === 'upi';
}

function roundMoney(val: number): number {
  return Number(val.toFixed(2));
}

function roundQty(val: number): number {
  return Number(val.toFixed(3));
}

/**
 * Look up a bill and its line items by human-readable bill_id (e.g. bill-241225-101)
 */
export async function getBillByBillId(
  billCode: string
): Promise<StoreResponse<BillLookupResult>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  const trimmed = billCode.trim();
  if (!trimmed) {
    return { data: null, error: 'Please enter a Bill ID.' };
  }

  try {
    const { data: billData, error: billError } = await supabase
      .from('bills')
      .select(
        `
        id,
        bill_id,
        subtotal,
        discount,
        total,
        status,
        created_at,
        items:bill_items (
          id,
          bill_id,
          product_id,
          quantity,
          mrp,
          discount,
          selling_price,
          row_total,
          product:products (
            id,
            product_id,
            name,
            retail_quantity
          )
        )
      `
      )
      .ilike('bill_id', trimmed)
      .limit(1)
      .maybeSingle();

    if (billError) {
      return { data: null, error: billError.message };
    }

    const rawBill = billData as
      | {
          id: string;
          bill_id: string;
          subtotal: number;
          discount: number;
          total: number;
          status: string;
          created_at: string;
          items: Array<{
            id: string;
            bill_id: string;
            product_id: string;
            quantity: number;
            mrp: number;
            discount: number;
            selling_price: number;
            row_total: number;
            product: {
              id: string;
              product_id: string;
              name: string;
              retail_quantity: number;
            } | null;
          }>;
        }
      | null;

    if (!rawBill) {
      return { data: null, error: `No bill found with Bill ID "${trimmed}".` };
    }

    const items: BillItemLookup[] = (rawBill.items || []).map((item) => ({
      id: item.id,
      bill_id: item.bill_id,
      product_id: item.product_id,
      product_name: item.product?.name || 'Unknown Product',
      product_code: item.product?.product_id || item.product_id,
      quantity: Number(item.quantity) || 0,
      mrp: Number(item.mrp) || 0,
      discount: Number(item.discount) || 0,
      selling_price: Number(item.selling_price) || 0,
      row_total: Number(item.row_total) || 0,
      retail_quantity: Number(item.product?.retail_quantity) || 0,
    }));

    return {
      data: {
        id: rawBill.id,
        bill_id: rawBill.bill_id,
        subtotal: Number(rawBill.subtotal) || 0,
        discount: Number(rawBill.discount) || 0,
        total: Number(rawBill.total) || 0,
        status: rawBill.status,
        created_at: rawBill.created_at,
        items,
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch bill';
    return { data: null, error: message };
  }
}

/**
 * Fetch return_bills within a date range (YYYY-MM-DD inclusive)
 */
export async function getReturnBills(params: {
  fromDate: string;
  toDate: string;
}): Promise<StoreResponse<ReturnBillWithBill[]>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  try {
    let query = supabase
      .from('return_bills')
      .select('*, bills ( id, bill_id, total )')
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
        ReturnBill & {
          bills: { id: string; bill_id: string; total: number } | null;
        }
      >) || []
    ).map((row) => ({
      id: row.id,
      o_bill_id: row.o_bill_id,
      amount: Number(row.amount) || 0,
      date: row.date,
      notes: row.notes ?? null,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      bill_code: row.bills?.bill_id || row.o_bill_id,
      bill_total: Number(row.bills?.total) || 0,
    }));

    return { data: rows, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch return bills';
    return { data: null, error: message };
  }
}

/**
 * Fetch a single return_bill with its return_items and original bill items
 */
export async function getReturnBillById(
  id: string
): Promise<StoreResponse<ReturnBillDetail>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!id || !id.trim()) {
    return { data: null, error: 'Invalid return bill ID.' };
  }

  try {
    const { data: returnData, error: returnError } = await supabase
      .from('return_bills')
      .select('*, bills ( id, bill_id, total )')
      .eq('id', id)
      .single();

    if (returnError) {
      return { data: null, error: returnError.message };
    }

    const rawReturn = returnData as
      | (ReturnBill & {
          bills: { id: string; bill_id: string; total: number } | null;
        })
      | null;

    if (!rawReturn) {
      return { data: null, error: 'Return bill not found.' };
    }

    const [returnItemsRes, billItemsRes] = await Promise.all([
      supabase
        .from('return_items')
        .select(
          `
          *,
          bill_item:bill_items (
            id,
            product_id,
            quantity,
            selling_price,
            product:products (
              id,
              product_id,
              name,
              retail_quantity
            )
          )
        `
        )
        .eq('return_id', id)
        .order('created_at', { ascending: true }),
      supabase
        .from('bill_items')
        .select(
          `
          id,
          bill_id,
          product_id,
          quantity,
          mrp,
          discount,
          selling_price,
          row_total,
          product:products (
            id,
            product_id,
            name,
            retail_quantity
          )
        `
        )
        .eq('bill_id', rawReturn.o_bill_id),
    ]);

    if (returnItemsRes.error) {
      return { data: null, error: returnItemsRes.error.message };
    }
    if (billItemsRes.error) {
      return { data: null, error: billItemsRes.error.message };
    }

    const rawReturnItems =
      (returnItemsRes.data as Array<
        ReturnItem & {
          bill_item: {
            id: string;
            product_id: string;
            quantity: number;
            selling_price: number;
            product: {
              id: string;
              product_id: string;
              name: string;
              retail_quantity: number;
            } | null;
          } | null;
        }
      >) || [];

    const rawBillItems =
      (billItemsRes.data as Array<{
        id: string;
        bill_id: string;
        product_id: string;
        quantity: number;
        mrp: number;
        discount: number;
        selling_price: number;
        row_total: number;
        product: {
          id: string;
          product_id: string;
          name: string;
          retail_quantity: number;
        } | null;
      }>) || [];

    return {
      data: {
        return_bill: {
          id: rawReturn.id,
          o_bill_id: rawReturn.o_bill_id,
          amount: Number(rawReturn.amount) || 0,
          date: rawReturn.date,
          notes: rawReturn.notes ?? null,
          status: rawReturn.status,
          created_at: rawReturn.created_at,
          updated_at: rawReturn.updated_at,
          bill_code: rawReturn.bills?.bill_id || rawReturn.o_bill_id,
          bill_total: Number(rawReturn.bills?.total) || 0,
        },
        items: rawReturnItems.map((item) => ({
          id: item.id,
          return_id: item.return_id,
          o_bill_item_id: item.o_bill_item_id,
          qty: Number(item.qty) || 0,
          amount: Number(item.amount) || 0,
          row_total: Number(item.row_total) || 0,
          item_status: item.item_status,
          notes: item.notes ?? null,
          created_at: item.created_at,
          updated_at: item.updated_at,
          product_id: item.bill_item?.product_id || '',
          product_name: item.bill_item?.product?.name || 'Unknown Product',
          product_code: item.bill_item?.product?.product_id || '',
          original_qty: Number(item.bill_item?.quantity) || 0,
          original_selling_price: Number(item.bill_item?.selling_price) || 0,
          retail_quantity: Number(item.bill_item?.product?.retail_quantity) || 0,
        })),
        bill_items: rawBillItems.map((bi) => ({
          id: bi.id,
          bill_id: bi.bill_id,
          product_id: bi.product_id,
          product_name: bi.product?.name || 'Unknown Product',
          product_code: bi.product?.product_id || bi.product_id,
          quantity: Number(bi.quantity) || 0,
          mrp: Number(bi.mrp) || 0,
          discount: Number(bi.discount) || 0,
          selling_price: Number(bi.selling_price) || 0,
          row_total: Number(bi.row_total) || 0,
          retail_quantity: Number(bi.product?.retail_quantity) || 0,
        })),
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load return bill details';
    return { data: null, error: message };
  }
}

/**
 * Helper to validate return items against original bill_items and return product mappings
 */
async function validateAndPrepareReturnItems(
  oBillId: string,
  items: ReturnItemInput[]
): Promise<{
  billCode: string;
  preparedItems: Array<{
    o_bill_item_id: string;
    product_id: string;
    qty: number;
    amount: number;
    row_total: number;
    item_status: ReturnItemStatus;
    notes: string | null;
  }>;
  totalAmount: number;
  error: string | null;
}> {
  if (!items || items.length === 0) {
    return {
      billCode: '',
      preparedItems: [],
      totalAmount: 0,
      error: 'Please select at least one bill item to return.',
    };
  }

  const [billRes, billItemsRes] = await Promise.all([
    supabase.from('bills').select('id, bill_id').eq('id', oBillId).single(),
    supabase
      .from('bill_items')
      .select('id, bill_id, product_id, quantity')
      .eq('bill_id', oBillId),
  ]);

  if (billRes.error) {
    return {
      billCode: '',
      preparedItems: [],
      totalAmount: 0,
      error: billRes.error.message || 'Original bill not found.',
    };
  }
  const billRow = billRes.data as { id: string; bill_id: string } | null;
  if (!billRow) {
    return {
      billCode: '',
      preparedItems: [],
      totalAmount: 0,
      error: 'Original bill not found.',
    };
  }

  if (billItemsRes.error) {
    return {
      billCode: '',
      preparedItems: [],
      totalAmount: 0,
      error: billItemsRes.error.message,
    };
  }

  const billItemMap = new Map<
    string,
    { id: string; product_id: string; quantity: number }
  >();
  (
    (billItemsRes.data as Array<{
      id: string;
      bill_id: string;
      product_id: string;
      quantity: number;
    }>) || []
  ).forEach((bi) => {
    billItemMap.set(bi.id, bi);
  });

  const preparedItems: Array<{
    o_bill_item_id: string;
    product_id: string;
    qty: number;
    amount: number;
    row_total: number;
    item_status: ReturnItemStatus;
    notes: string | null;
  }> = [];

  let totalAmount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const rowNum = i + 1;

    const origItem = billItemMap.get(item.o_bill_item_id);
    if (!origItem) {
      return {
        billCode: billRow.bill_id,
        preparedItems: [],
        totalAmount: 0,
        error: `Item #${rowNum}: Selected item does not belong to the bill.`,
      };
    }

    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return {
        billCode: billRow.bill_id,
        preparedItems: [],
        totalAmount: 0,
        error: `Item #${rowNum}: Return quantity must be greater than 0.`,
      };
    }
    if (qtyNum > Number(origItem.quantity)) {
      return {
        billCode: billRow.bill_id,
        preparedItems: [],
        totalAmount: 0,
        error: `Item #${rowNum}: Return quantity (${qtyNum}) exceeds billed quantity (${origItem.quantity}).`,
      };
    }

    const amountNum = Number(item.amount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      return {
        billCode: billRow.bill_id,
        preparedItems: [],
        totalAmount: 0,
        error: `Item #${rowNum}: Return amount cannot be negative.`,
      };
    }

    if (!isValidItemStatus(item.item_status)) {
      return {
        billCode: billRow.bill_id,
        preparedItems: [],
        totalAmount: 0,
        error: `Item #${rowNum}: Invalid item status.`,
      };
    }

    const rowTotal = roundMoney(qtyNum * amountNum);
    totalAmount = roundMoney(totalAmount + rowTotal);

    preparedItems.push({
      o_bill_item_id: item.o_bill_item_id,
      product_id: origItem.product_id,
      qty: roundQty(qtyNum),
      amount: roundMoney(amountNum),
      row_total: rowTotal,
      item_status: item.item_status,
      notes: item.notes && item.notes.trim() !== '' ? item.notes.trim() : null,
    });
  }

  return {
    billCode: billRow.bill_id,
    preparedItems,
    totalAmount,
    error: null,
  };
}

/**
 * Helper to apply retail_quantity stock increments for saleable returned items
 * and insert an expense record when a return bill is completed.
 */
async function applyCompletionSideEffects(params: {
  billCode: string;
  totalAmount: number;
  paymentMode: ExpensePaymentMode;
  notes: string | null;
  preparedItems: Array<{
    product_id: string;
    qty: number;
    item_status: ReturnItemStatus;
  }>;
}): Promise<{
  error: string | null;
  rollback: () => Promise<void>;
}> {
  const prevRetailMap = new Map<string, number>();
  const deltaMap = new Map<string, number>();

  for (const item of params.preparedItems) {
    if (item.item_status !== 'saleable') continue;
    deltaMap.set(
      item.product_id,
      roundQty((deltaMap.get(item.product_id) || 0) + item.qty)
    );
  }

  const updatedProductIds: string[] = [];
  let createdExpenseId: string | null = null;

  const rollback = async () => {
    for (const prodId of updatedProductIds) {
      const orig = prevRetailMap.get(prodId);
      if (orig !== undefined) {
        await supabase
          .from('products')
          .update({ retail_quantity: orig } as never)
          .eq('id', prodId);
      }
    }
    if (createdExpenseId) {
      await supabase.from('expenses').delete().eq('id', createdExpenseId);
    }
  };

  // 1. Update products.retail_quantity for saleable items
  if (deltaMap.size > 0) {
    const productIds = Array.from(deltaMap.keys());
    const { data: productsData, error: fetchError } = await supabase
      .from('products')
      .select('id, retail_quantity')
      .in('id', productIds);

    if (fetchError) {
      return { error: fetchError.message, rollback };
    }

    (
      (productsData as Array<Pick<Product, 'id' | 'retail_quantity'>>) || []
    ).forEach((p) => {
      prevRetailMap.set(p.id, Number(p.retail_quantity) || 0);
    });

    for (const [prodId, delta] of deltaMap.entries()) {
      const currentRetail = prevRetailMap.get(prodId);
      if (currentRetail === undefined) {
        await rollback();
        return { error: 'One of the returned products could not be found.', rollback };
      }

      const nextRetail = roundQty(currentRetail + delta);
      const { error: updateError } = await supabase
        .from('products')
        .update({ retail_quantity: nextRetail } as never)
        .eq('id', prodId);

      if (updateError) {
        await rollback();
        return {
          error: `Failed to update retail stock: ${updateError.message}`,
          rollback,
        };
      }
      updatedProductIds.push(prodId);
    }
  }

  // 2. Insert into expenses table
  const expenseNotes = params.notes
    ? `Return Bill (${params.billCode}) - ${params.notes}`
    : `Return Bill (${params.billCode})`;

  const { data: expenseData, error: expenseError } = await supabase
    .from('expenses')
    .insert({
      amount: roundMoney(params.totalAmount),
      mode_type: params.paymentMode,
      notes: expenseNotes,
    } as never)
    .select('id')
    .single();

  if (expenseError) {
    await rollback();
    return {
      error: `Failed to record return expense: ${expenseError.message}`,
      rollback,
    };
  }

  if (expenseData) {
    createdExpenseId = (expenseData as { id: string }).id;
  }

  return { error: null, rollback };
}

/**
 * Create a return bill and its return_items.
 * If status === 'completed':
 *   - increases products.retail_quantity for items where item_status === 'saleable'
 *   - inserts an expense record with mode_type = payment_mode
 */
export async function createReturnBill(
  input: CreateReturnBillInput
): Promise<StoreResponse<ReturnBill>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.o_bill_id || !input.o_bill_id.trim()) {
    return { data: null, error: 'Please select an original bill.' };
  }
  if (!input.date || !input.date.trim()) {
    return { data: null, error: 'Please select a date.' };
  }
  if (!isValidReturnStatus(input.status)) {
    return { data: null, error: 'Invalid return bill status.' };
  }
  if (input.status === 'completed' && !isValidExpensePaymentMode(input.payment_mode)) {
    return { data: null, error: 'Please select a payment type (Cash or UPI).' };
  }

  try {
    const validation = await validateAndPrepareReturnItems(
      input.o_bill_id,
      input.items
    );
    if (validation.error) {
      return { data: null, error: validation.error };
    }

    const cleanNotes =
      input.notes && input.notes.trim() !== '' ? input.notes.trim() : null;

    // 1. Insert return_bills row
    const { data: createdData, error: insertError } = await supabase
      .from('return_bills')
      .insert({
        o_bill_id: input.o_bill_id,
        amount: validation.totalAmount,
        date: input.date.trim(),
        notes: cleanNotes,
        status: input.status,
      } as never)
      .select()
      .single();

    if (insertError) {
      return { data: null, error: insertError.message };
    }
    const createdReturn = createdData as ReturnBill | null;
    if (!createdReturn) {
      return { data: null, error: 'Failed to create return bill.' };
    }

    // 2. Insert return_items rows
    const { error: itemsError } = await supabase.from('return_items').insert(
      validation.preparedItems.map((item) => ({
        return_id: createdReturn.id,
        o_bill_item_id: item.o_bill_item_id,
        qty: item.qty,
        amount: item.amount,
        row_total: item.row_total,
        item_status: item.item_status,
        notes: item.notes,
      })) as never
    );

    if (itemsError) {
      await supabase.from('return_bills').delete().eq('id', createdReturn.id);
      return { data: null, error: `Failed to save return items: ${itemsError.message}` };
    }

    // 3. If completed, apply saleable stock updates & record expense
    if (input.status === 'completed' && input.payment_mode) {
      const sideEffects = await applyCompletionSideEffects({
        billCode: validation.billCode,
        totalAmount: validation.totalAmount,
        paymentMode: input.payment_mode,
        notes: cleanNotes,
        preparedItems: validation.preparedItems,
      });

      if (sideEffects.error) {
        await supabase.from('return_bills').delete().eq('id', createdReturn.id);
        return { data: null, error: sideEffects.error };
      }
    }

    return { data: createdReturn, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save return bill';
    return { data: null, error: message };
  }
}

/**
 * Update a draft return_bill and its return_items.
 * Editing is only permitted while existing status === 'draft'.
 * If status transitions to 'completed', applies saleable stock increments and inserts into expenses.
 */
export async function updateReturnBill(
  input: UpdateReturnBillInput
): Promise<StoreResponse<ReturnBill>> {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: 'Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  if (!input.id || !input.id.trim()) {
    return { data: null, error: 'Invalid return bill ID.' };
  }
  if (!input.date || !input.date.trim()) {
    return { data: null, error: 'Please select a date.' };
  }
  if (!isValidReturnStatus(input.status)) {
    return { data: null, error: 'Invalid return bill status.' };
  }
  if (input.status === 'completed' && !isValidExpensePaymentMode(input.payment_mode)) {
    return { data: null, error: 'Please select a payment type (Cash or UPI).' };
  }

  try {
    const { data: existingData, error: existingError } = await supabase
      .from('return_bills')
      .select('*')
      .eq('id', input.id)
      .single();

    if (existingError) {
      return { data: null, error: existingError.message };
    }
    const existing = existingData as ReturnBill | null;
    if (!existing) {
      return { data: null, error: 'Return bill not found.' };
    }
    if (existing.status !== 'draft') {
      return {
        data: null,
        error: 'Only draft return bills can be edited. Completed return bills are locked.',
      };
    }

    const validation = await validateAndPrepareReturnItems(
      existing.o_bill_id,
      input.items
    );
    if (validation.error) {
      return { data: null, error: validation.error };
    }

    const cleanNotes =
      input.notes && input.notes.trim() !== '' ? input.notes.trim() : null;

    // 1. If transitioning to completed, run stock + expense side effects first
    let rollbackSideEffects: (() => Promise<void>) | null = null;
    if (input.status === 'completed' && input.payment_mode) {
      const sideEffects = await applyCompletionSideEffects({
        billCode: validation.billCode,
        totalAmount: validation.totalAmount,
        paymentMode: input.payment_mode,
        notes: cleanNotes,
        preparedItems: validation.preparedItems,
      });

      if (sideEffects.error) {
        return { data: null, error: sideEffects.error };
      }
      rollbackSideEffects = sideEffects.rollback;
    }

    // 2. Replace return_items for the draft return bill
    const { error: deleteItemsError } = await supabase
      .from('return_items')
      .delete()
      .eq('return_id', existing.id);

    if (deleteItemsError) {
      if (rollbackSideEffects) await rollbackSideEffects();
      return {
        data: null,
        error: `Failed to update return items: ${deleteItemsError.message}`,
      };
    }

    const { error: insertItemsError } = await supabase
      .from('return_items')
      .insert(
        validation.preparedItems.map((item) => ({
          return_id: existing.id,
          o_bill_item_id: item.o_bill_item_id,
          qty: item.qty,
          amount: item.amount,
          row_total: item.row_total,
          item_status: item.item_status,
          notes: item.notes,
        })) as never
      );

    if (insertItemsError) {
      if (rollbackSideEffects) await rollbackSideEffects();
      return {
        data: null,
        error: `Failed to save updated return items: ${insertItemsError.message}`,
      };
    }

    // 3. Update return_bills row
    const { data: updatedData, error: updateError } = await supabase
      .from('return_bills')
      .update({
        amount: validation.totalAmount,
        date: input.date.trim(),
        notes: cleanNotes,
        status: input.status,
      } as never)
      .eq('id', existing.id)
      .select()
      .single();

    if (updateError) {
      if (rollbackSideEffects) await rollbackSideEffects();
      return { data: null, error: updateError.message };
    }

    const updated = updatedData as ReturnBill | null;
    if (!updated) {
      if (rollbackSideEffects) await rollbackSideEffects();
      return { data: null, error: 'Failed to update return bill.' };
    }

    return { data: updated, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update return bill';
    return { data: null, error: message };
  }
}
