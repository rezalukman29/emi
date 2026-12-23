export type FinanceFilter = 'ALL' | 'TO_COLLECT' | 'OVERDUE' | 'NO_CONTRACT';
export type FinanceSort = 'event_name' | 'event_start' | 'lifecycle_status' | 'contract_value' | 'total_cost' | 'margin' | 'invoiced_total' | 'paid_total' | 'outstanding_total' | 'overdue_total';
export interface ProjectFinanceParams { page?: number; limit?: number; search?: string; filter?: FinanceFilter; sort_by?: FinanceSort; sort?: 'ASC' | 'DESC' }
export interface ProjectFinanceItem {
  event_id: number; event_code: string; event_name: string; event_start: string; event_end: string; lifecycle_status: string;
  contract: { client_name: string; is_set: boolean; value: number };
  summary: { revenue: number; total_cost: number; rental_cost: number; outsource_cost: number; manual_cost: number; margin: number; margin_percentage: number; invoiced_total: number; paid_total: number; outstanding_total: number; overdue_total: number };
  billing: { invoice_count: number; status: string; next_due_invoice?: { id: number; number: string; due_date: string; outstanding_amount: number; status: string } | null };
}
export interface ProjectFinanceList {
  data: ProjectFinanceItem[]; page: number; total_pages: number; total_records: number; record_per_page: number;
  counts: { all: number; to_collect: number; overdue: number; no_contract: number };
  summary: { due_in_7_days: number; overdue_total: number; outstanding_total: number; average_margin_percentage: number; margin_total: number; margin_event_count: number };
  meta: { currency: string; generated_at: string; timezone: string; today: string };
}
