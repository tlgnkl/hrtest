/**
 * Типы данных приложения.
 */

export interface Employee {
  id: string;
  full_name: string;
  role: string | null;
  status: string;
}

export interface LLMAnalysis {
  category: string;
  summary: string;
  priority: 'low' | 'medium' | 'high';
  estimated_hours: number;
}

export interface RequestResponse {
  id: string;
  description: string;
  created_at: string | null;
}

export interface OrderResponse {
  id: string;
  request_id: string;
  employee_id: string;
  order_summary: string | null;
  amount: number | null;
  created_at: string | null;
}

export interface ProcessRequestResponse {
  request: RequestResponse;
  order: OrderResponse;
  employee: Employee;
  analysis: LLMAnalysis;
  message: string;
}

export interface Stats {
  total_requests: number;
  total_orders: number;
  total_employees: number;
  total_amount: number;
  by_category: Record<string, number>;
}

export interface HealthResponse {
  status: string;
  llm_configured: boolean;
  supabase_configured: boolean;
}

export type TabType = 'form' | 'orders' | 'stats';

export type Priority = 'low' | 'medium' | 'high';
