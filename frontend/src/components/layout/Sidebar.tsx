/**
 * Компонент боковой панели.
 * Минималистичный дизайн в стиле shadcn/ui.
 */
import { useState } from 'react';
import { 
  TrendingUp, 
  DollarSign,
  ChevronRight,
  Trophy,
  Clock
} from 'lucide-react';
import { Card, Modal } from '../ui';
import { OrderDetailModal } from '../features';
import { formatCurrency } from '../../lib/utils';
import type { Employee, Stats, OrderResponse } from '../../types';

interface SidebarProps {
  employees: Employee[];
  stats: Stats | null;
  orders: OrderResponse[];
  getEmployeeById: (id: string) => Employee | undefined;
}

export function Sidebar({ employees, stats, orders, getEmployeeById }: SidebarProps) {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);
  const [showAllEmployees, setShowAllEmployees] = useState(false);

  // Последние 3 заказа
  const recentOrders = orders.slice(0, 3);

  // Средний чек
  const avgCheck = stats && stats.total_orders > 0 
    ? Math.round(stats.total_amount / stats.total_orders) 
    : 0;

  // Статистика по работникам
  const employeeStats = orders.reduce((acc, order) => {
    if (!acc[order.employee_id]) {
      acc[order.employee_id] = { count: 0, amount: 0 };
    }
    acc[order.employee_id].count += 1;
    acc[order.employee_id].amount += order.amount || 0;
    return acc;
  }, {} as Record<string, { count: number; amount: number }>);

  const topEmployeeId = Object.entries(employeeStats)
    .sort(([, a], [, b]) => b.count - a.count)[0]?.[0];

  return (
    <div className="space-y-4">
      {/* Ключевые метрики */}
      {stats && (
        <Card padding={false} className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h3 className="text-sm font-medium text-slate-900">Сводка</h3>
          </div>
          <div className="divide-y divide-slate-100">
            <MetricRow
              icon={<TrendingUp className="w-4 h-4" />}
              label="Заказов"
              value={stats.total_orders.toString()}
            />
            <MetricRow
              icon={<DollarSign className="w-4 h-4" />}
              label="Выручка"
              value={formatCurrency(stats.total_amount)}
            />
            <MetricRow
              icon={<Clock className="w-4 h-4" />}
              label="Средний чек"
              value={formatCurrency(avgCheck)}
            />
          </div>
        </Card>
      )}

      {/* Недавние заказы */}
      {recentOrders.length > 0 && (
        <Card padding={false} className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h3 className="text-sm font-medium text-slate-900">Недавние заказы</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {recentOrders.map((order, index) => {
              const employee = getEmployeeById(order.employee_id);
              return (
                <button
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left animate-in fade-in slide-in-from-top-1"
                  style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'backwards' }}
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 text-xs font-medium">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {order.order_summary || 'Без описания'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {employee?.full_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {formatCurrency(order.amount || 0)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Команда */}
      <Card padding={false} className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-medium text-slate-900">Команда</h3>
          <span className="text-xs text-slate-400">{employees.length}</span>
        </div>
        
        {employees.length === 0 ? (
          <p className="text-slate-500 text-sm p-4 text-center">Нет работников</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {employees.slice(0, 3).map((emp, index) => {
              const empStats = employeeStats[emp.id] || { count: 0, amount: 0 };
              const isTop = emp.id === topEmployeeId && empStats.count > 0;
              
              return (
                <button
                  key={emp.id}
                  onClick={() => setSelectedEmployee(emp)}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left animate-in fade-in slide-in-from-top-1"
                  style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'backwards' }}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium ${
                    isTop 
                      ? 'bg-amber-100 text-amber-700' 
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {emp.full_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-slate-900 truncate">{emp.full_name}</p>
                      {isTop && <Trophy className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-500">{emp.role || 'Специалист'}</p>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{empStats.count}</p>
                      <p className="text-xs text-slate-400">заказов</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              );
            })}
            
            {employees.length > 3 && (
              <button
                onClick={() => setShowAllEmployees(true)}
                className="w-full px-4 py-3 text-sm text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1"
              >
                Показать всех ({employees.length})
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </Card>

      {/* Модальное окно сотрудника */}
      <Modal
        isOpen={!!selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        title={selectedEmployee?.full_name || ''}
        subtitle={selectedEmployee?.role || 'Специалист'}
      >
        {selectedEmployee && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center text-xl font-semibold ${
                selectedEmployee.id === topEmployeeId 
                  ? 'bg-amber-100 text-amber-700' 
                  : 'bg-slate-100 text-slate-600'
              }`}>
                {selectedEmployee.full_name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-lg font-semibold text-slate-900">{selectedEmployee.full_name}</p>
                  {selectedEmployee.id === topEmployeeId && (
                    <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full flex items-center gap-1">
                      <Trophy className="w-3 h-3" /> Лидер
                    </span>
                  )}
                </div>
                <p className="text-slate-500">{selectedEmployee.role || 'Специалист'}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 bg-slate-50 rounded-lg text-center">
                <p className="text-2xl font-bold text-slate-900">
                  {employeeStats[selectedEmployee.id]?.count || 0}
                </p>
                <p className="text-sm text-slate-500">заказов</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-lg text-center">
                <p className="text-xl font-bold text-slate-900">
                  {formatCurrency(employeeStats[selectedEmployee.id]?.amount || 0)}
                </p>
                <p className="text-sm text-slate-500">сумма</p>
              </div>
            </div>

            {/* Заказы сотрудника */}
            <div>
              <p className="text-sm font-medium text-slate-900 mb-2">Последние заказы</p>
              <div className="space-y-2 max-h-48 overflow-auto">
                {orders
                  .filter(o => o.employee_id === selectedEmployee.id)
                  .slice(0, 5)
                  .map(order => (
                    <div key={order.id} className="p-3 bg-slate-50 rounded-lg flex items-center justify-between">
                      <span className="text-sm text-slate-700 truncate flex-1">
                        {order.order_summary || 'Без описания'}
                      </span>
                      <span className="text-sm font-medium text-slate-900 ml-2">
                        {formatCurrency(order.amount || 0)}
                      </span>
                    </div>
                  ))}
                {orders.filter(o => o.employee_id === selectedEmployee.id).length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-4">Нет заказов</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Модальное окно заказа (переиспользуем компонент) */}
      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        getEmployeeById={getEmployeeById}
      />

      {/* Модальное окно всех сотрудников */}
      <Modal
        isOpen={showAllEmployees}
        onClose={() => setShowAllEmployees(false)}
        title="Команда"
        subtitle={`${employees.length} сотрудников`}
      >
        <div className="space-y-2 max-h-[400px] overflow-auto">
          {employees.map(emp => {
            const empStats = employeeStats[emp.id] || { count: 0, amount: 0 };
            const isTop = emp.id === topEmployeeId && empStats.count > 0;
            
            return (
              <button
                key={emp.id}
                onClick={() => {
                  setShowAllEmployees(false);
                  setSelectedEmployee(emp);
                }}
                className="w-full p-3 bg-slate-50 rounded-lg flex items-center gap-3 hover:bg-slate-100 transition-colors text-left"
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
                  isTop ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'
                }`}>
                  {emp.full_name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-medium text-slate-900">{emp.full_name}</p>
                    {isTop && <Trophy className="w-3 h-3 text-amber-500" />}
                  </div>
                  <p className="text-sm text-slate-500">{emp.role || 'Специалист'}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-slate-900">{empStats.count}</p>
                  <p className="text-xs text-slate-400">{formatCurrency(empStats.amount)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

// Компонент строки метрики
function MetricRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
          {icon}
        </div>
        <span className="text-sm text-slate-600">{label}</span>
      </div>
      <span className="text-sm font-semibold text-slate-900 tabular-nums">{value}</span>
    </div>
  );
}
