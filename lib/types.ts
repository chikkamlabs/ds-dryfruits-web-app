// ============================================================================
// DS DRY FRUITS BILLING & INVENTORY MANAGEMENT SYSTEM
// Data Table Types & Database Schema Definitions
// ============================================================================

export type UserRole = 'admin' | 'staff' | 'associate';
export type UserStatus = 'active' | 'inactive';
export type CustomerStatus = 'active' | 'inactive';
export type CategoryStatus = 'active' | 'inactive';
export type ProductStatus = 'active' | 'inactive';
export type PurchaseStatus = 'draft' | 'completed' | 'cancelled';
export type BillStatus = 'draft' | 'completed' | 'cancelled' | 'refunded';
export type PaymentMode = 'cash' | 'upi' | 'credit';
export type TransactionCalculation = 'sum' | 'subtract';
export type ExpensePaymentMode = 'cash' | 'upi';
export type StorageLoc = 'retail' | 'warehouse';
export type StockAdjustmentFunction = 'add' | 'remove';
export type StaffSalaryType = 'advance' | 'salary' | 'debt';
export type TransferInvStatus = 'pending' | 'completed';
export type MakeProductsStatus = 'pending' | 'completed';
export type ReturnBillStatus = 'draft' | 'completed';
export type ReturnItemStatus = 'saleable' | 'damage' | 'repair';
export type ExchangeWhoPays = 'customer' | 'store';
export type ExchangeStatus = 'draft' | 'completed';
export type AttendanceStatus = 'present' | 'halfday' | 'absent';

// Table 1: profiles
export interface Profile {
  id: string; // UUID references auth.users
  name: string | null;
  email: string;
  mobile: string | null;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

// Table 2: customers
export interface Customer {
  id: string;
  name: string;
  mobile: string | null;
  points: number;
  credit: number;
  location: string | null;
  address: string | null;
  status: CustomerStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 3: categories
export interface Category {
  id: string;
  category_id: string;
  name: string;
  status: CategoryStatus;
  created_at: string;
  updated_at: string;
}

// Table 4: distributors
export interface Distributor {
  id: string;
  distributor_code: string;
  name: string;
  location: string | null;
  balance_amount: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 4b: units
export interface Unit {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

// Table 5: products
export interface Product {
  id: string;
  product_id: string;
  barcode: string | null;
  name: string;
  category_id: string | null;
  core_product: string | null;
  unit: string | null;
  mrp: number;
  discount: number;
  selling_price: number;
  retail_quantity: number;
  warehouse_quantity: number;
  low_selling_price: number | null;
  low_warehouse_quantity: number | null;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

// Table 6: purchases
export interface Purchase {
  id: string;
  purchase_id: string;
  distributor_id: string | null;
  quantity: number;
  status: PurchaseStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 7: purchase_items
export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id: string;
  product_name: string;
  retail_quantity: number;
  warehouse_quantity: number;
  created_at: string;
  updated_at: string;
}

// Table 8: bills
export interface Bill {
  id: string;
  bill_id: string;
  customer_id: string | null;
  subtotal: number;
  discount: number;
  total: number;
  status: BillStatus;
  created_at: string;
  updated_at: string;
}

// Table 9: bill_items
export interface BillItem {
  id: string;
  bill_id: string;
  product_id: string;
  quantity: number;
  mrp: number;
  discount: number;
  selling_price: number;
  row_total: number;
  created_at: string;
  updated_at: string;
}

// Table 10: bill_payments
export interface BillPayment {
  id: string;
  bill_id: string;
  mode: PaymentMode;
  amount: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 11: customer_transactions
export interface CustomerTransaction {
  id: string;
  customer_id: string;
  bill_id: string | null;
  calculation: TransactionCalculation;
  amount: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 12: expenses
export interface Expense {
  id: string;
  amount: number;
  mode_type: ExpensePaymentMode;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 13: stock_adjustments
export interface StockAdjustment {
  id: string;
  product_id: string;
  location: StorageLoc;
  qty: number;
  function: StockAdjustmentFunction;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

// Table 14: distributor_transactions
export interface DistributorTransaction {
  id: string;
  distributor_id: string;
  amount: number;
  trans_function: TransactionCalculation;
  balance: number;
  date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 15: staffs
export interface Staff {
  id: string;
  staff_id: string;
  name: string;
  mobile: string | null;
  pass_code: string | null;
  base_salary: number;
  address: string | null;
  created_at: string;
  updated_at: string;
}

// Table 16: staff_salaries
export interface StaffSalary {
  id: string;
  staff_id: string;
  amount: number;
  type: StaffSalaryType;
  date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 17: transfer_inv
export interface TransferInv {
  id: string;
  product_id: string;
  qty: number;
  from_loc: StorageLoc;
  to_loc: StorageLoc;
  staff_id: string | null;
  status: TransferInvStatus;
  notes: string | null;
  date: string;
  created_at: string;
  updated_at: string;
}

// Table 18: make_products
export interface MakeProduct {
  id: string;
  staff_id: string | null;
  status: MakeProductsStatus;
  date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 19: from_make_products
export interface FromMakeProduct {
  id: string;
  make_products_id: string;
  product_id: string;
  from_loc: StorageLoc;
  qty: number;
  status: MakeProductsStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 20: to_make_products
export interface ToMakeProduct {
  id: string;
  make_products_id: string;
  product_id: string;
  to_loc: StorageLoc;
  qty: number;
  status: MakeProductsStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 21: return_bills
export interface ReturnBill {
  id: string;
  o_bill_id: string;
  amount: number;
  date: string;
  notes: string | null;
  status: ReturnBillStatus;
  created_at: string;
  updated_at: string;
}

// Table 22: return_items
export interface ReturnItem {
  id: string;
  return_id: string;
  o_bill_item_id: string;
  qty: number;
  amount: number;
  row_total: number;
  item_status: ReturnItemStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Table 23: exchanges
export interface Exchange {
  id: string;
  o_bill_id: string;
  return_id: string;
  n_bill_id: string | null;
  n_bill_amount: number;
  return_amount: number;
  payable_amount: number;
  who_pays: ExchangeWhoPays;
  date: string;
  notes: string | null;
  status: ExchangeStatus;
  created_at: string;
  updated_at: string;
}

// Table 24: staff_attendences
export interface StaffAttendence {
  id: string;
  staff_id: string;
  date: string;
  attendance_status: AttendanceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Supabase Database Type Map
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string; email: string };
        Update: Partial<Profile>;
        Relationships: [];
      };
      customers: {
        Row: Customer;
        Insert: Partial<Customer> & { name: string };
        Update: Partial<Customer>;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: Partial<Category> & { name: string };
        Update: Partial<Category>;
        Relationships: [];
      };
      distributors: {
        Row: Distributor;
        Insert: Partial<Distributor> & { name: string };
        Update: Partial<Distributor>;
        Relationships: [];
      };
      products: {
        Row: Product;
        Insert: Partial<Product> & { name: string };
        Update: Partial<Product>;
        Relationships: [];
      };
      purchases: {
        Row: Purchase;
        Insert: Partial<Purchase>;
        Update: Partial<Purchase>;
        Relationships: [];
      };
      purchase_items: {
        Row: PurchaseItem;
        Insert: Partial<PurchaseItem> & { purchase_id: string; product_id: string; product_name: string };
        Update: Partial<PurchaseItem>;
        Relationships: [];
      };
      bills: {
        Row: Bill;
        Insert: Partial<Bill>;
        Update: Partial<Bill>;
        Relationships: [];
      };
      bill_items: {
        Row: BillItem;
        Insert: Partial<BillItem> & { bill_id: string; product_id: string };
        Update: Partial<BillItem>;
        Relationships: [];
      };
      bill_payments: {
        Row: BillPayment;
        Insert: Partial<BillPayment> & { bill_id: string; mode: PaymentMode; amount: number };
        Update: Partial<BillPayment>;
        Relationships: [];
      };
      customer_transactions: {
        Row: CustomerTransaction;
        Insert: Partial<CustomerTransaction> & { customer_id: string; calculation: TransactionCalculation; amount: number };
        Update: Partial<CustomerTransaction>;
        Relationships: [];
      };
      expenses: {
        Row: Expense;
        Insert: Partial<Expense> & { amount: number; mode_type: ExpensePaymentMode };
        Update: Partial<Expense>;
        Relationships: [];
      };
      units: {
        Row: Unit;
        Insert: Partial<Unit> & { name: string };
        Update: Partial<Unit>;
        Relationships: [];
      };
      stock_adjustments: {
        Row: StockAdjustment;
        Insert: Partial<StockAdjustment> & {
          product_id: string;
          location: StorageLoc;
          qty: number;
          function: StockAdjustmentFunction;
        };
        Update: Partial<StockAdjustment>;
        Relationships: [];
      };
      distributor_transactions: {
        Row: DistributorTransaction;
        Insert: Partial<DistributorTransaction> & {
          distributor_id: string;
          amount: number;
          trans_function: TransactionCalculation;
        };
        Update: Partial<DistributorTransaction>;
        Relationships: [];
      };
      staffs: {
        Row: Staff;
        Insert: Partial<Staff> & {
          staff_id: string;
          name: string;
        };
        Update: Partial<Staff>;
        Relationships: [];
      };
      staff_salaries: {
        Row: StaffSalary;
        Insert: Partial<StaffSalary> & {
          staff_id: string;
          amount: number;
          type: StaffSalaryType;
        };
        Update: Partial<StaffSalary>;
        Relationships: [];
      };
      transfer_inv: {
        Row: TransferInv;
        Insert: Partial<TransferInv> & {
          product_id: string;
          qty: number;
          from_loc: StorageLoc;
          to_loc: StorageLoc;
        };
        Update: Partial<TransferInv>;
        Relationships: [];
      };
      make_products: {
        Row: MakeProduct;
        Insert: Partial<MakeProduct>;
        Update: Partial<MakeProduct>;
        Relationships: [];
      };
      from_make_products: {
        Row: FromMakeProduct;
        Insert: Partial<FromMakeProduct> & {
          make_products_id: string;
          product_id: string;
          from_loc: StorageLoc;
          qty: number;
        };
        Update: Partial<FromMakeProduct>;
        Relationships: [];
      };
      to_make_products: {
        Row: ToMakeProduct;
        Insert: Partial<ToMakeProduct> & {
          make_products_id: string;
          product_id: string;
          to_loc: StorageLoc;
          qty: number;
        };
        Update: Partial<ToMakeProduct>;
        Relationships: [];
      };
      return_bills: {
        Row: ReturnBill;
        Insert: Partial<ReturnBill> & {
          o_bill_id: string;
        };
        Update: Partial<ReturnBill>;
        Relationships: [];
      };
      return_items: {
        Row: ReturnItem;
        Insert: Partial<ReturnItem> & {
          return_id: string;
          o_bill_item_id: string;
          qty: number;
        };
        Update: Partial<ReturnItem>;
        Relationships: [];
      };
      exchanges: {
        Row: Exchange;
        Insert: Partial<Exchange> & {
          o_bill_id: string;
          return_id: string;
          who_pays: ExchangeWhoPays;
        };
        Update: Partial<Exchange>;
        Relationships: [];
      };
      staff_attendences: {
        Row: StaffAttendence;
        Insert: Partial<StaffAttendence> & {
          staff_id: string;
          attendance_status: AttendanceStatus;
        };
        Update: Partial<StaffAttendence>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: UserRole;
      user_status: UserStatus;
      customer_status: CustomerStatus;
      category_status: CategoryStatus;
      product_status: ProductStatus;
      purchase_status: PurchaseStatus;
      bill_status: BillStatus;
      payment_mode: PaymentMode;
      transaction_calculation: TransactionCalculation;
      expense_payment_mode: ExpensePaymentMode;
      storage_loc: StorageLoc;
      stock_adjustment_function: StockAdjustmentFunction;
      staff_salary_type: StaffSalaryType;
      transfer_inv_status: TransferInvStatus;
      make_products_status: MakeProductsStatus;
      return_bill_status: ReturnBillStatus;
      return_item_status: ReturnItemStatus;
      exchange_who_pays: ExchangeWhoPays;
      exchange_status: ExchangeStatus;
      attendance_status: AttendanceStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
