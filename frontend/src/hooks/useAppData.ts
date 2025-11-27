/**
 * Хук для загрузки и управления данными приложения.
 */
import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import { AUTO_REFRESH_INTERVAL } from '../lib/constants';
import type { Stats, Employee, OrderResponse, RequestResponse } from '../types';

interface AppData {
  stats: Stats | null;
  employees: Employee[];
  orders: OrderResponse[];
  requests: RequestResponse[];
  llmConfigured: boolean;
  lastUpdated: Date | null;
  isLoading: boolean;
  error: string | null;
  refresh: (showLoading?: boolean) => Promise<void>;
  getEmployeeById: (id: string) => Employee | undefined;
  getRequestById: (id: string) => RequestResponse | undefined;
}

export function useAppData(): AppData {
  const [stats, setStats] = useState<Stats | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [requests, setRequests] = useState<RequestResponse[]>([]);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setError(null);

    try {
      const [statsData, employeesData, ordersData, requestsData, health] = await Promise.all([
        api.getStats(),
        api.getEmployees(),
        api.getOrders(),
        api.getRequests(),
        api.getHealth(),
      ]);

      setStats(statsData);
      setEmployees(employeesData);
      setOrders(ordersData);
      setRequests(requestsData);
      setLlmConfigured(health.llm_configured);
      setLastUpdated(new Date());
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Ошибка загрузки данных';
      setError(message);
      console.error('Failed to load data:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    // Автообновление
    const interval = setInterval(() => loadData(false), AUTO_REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [loadData]);

  const getEmployeeById = useCallback(
    (id: string) => employees.find((e) => e.id === id),
    [employees]
  );

  const getRequestById = useCallback(
    (id: string) => requests.find((r) => r.id === id),
    [requests]
  );

  return {
    stats,
    employees,
    orders,
    requests,
    llmConfigured,
    lastUpdated,
    isLoading,
    error,
    refresh: loadData,
    getEmployeeById,
    getRequestById,
  };
}
