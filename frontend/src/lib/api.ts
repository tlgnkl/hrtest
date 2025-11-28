/**
 * API клиент для работы с бэкендом.
 */
import type {
  Employee,
  OrderResponse,
  RequestResponse,
  ProcessRequestResponse,
  Stats,
  HealthResponse,
} from '../types';

const API_BASE = '/api';

class ApiClient {
  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
      throw new Error(error.detail || `HTTP ${response.status}`);
    }

    return response.json();
  }

  async createRequest(message: string): Promise<ProcessRequestResponse> {
    return this.request<ProcessRequestResponse>('/requests', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }

  async getRequests(limit = 100): Promise<RequestResponse[]> {
    return this.request<RequestResponse[]>(`/requests?limit=${limit}`);
  }

  async getOrders(limit = 100): Promise<OrderResponse[]> {
    return this.request<OrderResponse[]>(`/orders?limit=${limit}`);
  }

  async getEmployees(): Promise<Employee[]> {
    return this.request<Employee[]>('/employees');
  }

  async getStats(): Promise<Stats> {
    return this.request<Stats>('/stats');
  }

  async getHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/health');
  }
}

export const api = new ApiClient();
