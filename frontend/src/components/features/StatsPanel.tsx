/**
 * Панель статистики.
 * Минималистичный дизайн в стиле shadcn/ui.
 */
import { useState } from 'react';
import { ChevronRight, Clock, User } from 'lucide-react';
import { Card, Modal } from '../ui';
import { formatCurrency, formatDate } from '../../lib/utils';
import type { Stats, OrderResponse, Employee } from '../../types';

interface StatsPanelProps {
  stats: Stats;
  orders: OrderResponse[];
  getEmployeeById: (id: string) => Employee | undefined;
}

// Цвета для категорий (приглушённые)
const CATEGORY_COLORS: Record<string, string> = {
  'аудит': 'bg-rose-500',
  'налоги': 'bg-amber-500',
  'регистрация': 'bg-emerald-500',
  'восстановление учёта': 'bg-violet-500',
  'консультация': 'bg-sky-500',
};

export function StatsPanel({ stats, orders, getEmployeeById }: StatsPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Вычисляем максимальное значение для масштабирования
  const maxCategoryCount = Math.max(...Object.values(stats.by_category), 1);
  const totalCategories = Object.values(stats.by_category).reduce((a, b) => a + b, 0) || 1;

  // Средний чек
  const avgCheck = stats.total_orders > 0 
    ? Math.round(stats.total_amount / stats.total_orders) 
    : 0;

  // Конверсия
  const conversion = stats.total_requests > 0 
    ? Math.round((stats.total_orders / stats.total_requests) * 100) 
    : 0;

  // Фильтруем заказы по выбранной категории
  const filteredOrders = selectedCategory
    ? orders.filter(o => {
        const summary = (o.order_summary || '').toLowerCase();
        const cat = selectedCategory.toLowerCase();
        if (cat === 'аудит') return summary.includes('аудит');
        if (cat === 'налоги') return summary.includes('налог') || summary.includes('ндс');
        if (cat === 'регистрация') return summary.includes('регистрац');
        if (cat === 'восстановление учёта') return summary.includes('восстановлен');
        return true;
      })
    : [];

  return (
    <>
      <div className="space-y-4">
        {/* Основные метрики */}
        <Card padding={false} className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Обзор</h2>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <div className="p-5">
              <p className="text-sm text-slate-500">Заявок</p>
              <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{stats.total_requests}</p>
            </div>
            <div className="p-5">
              <p className="text-sm text-slate-500">Заказов</p>
              <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{stats.total_orders}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-100">
            <div className="p-5">
              <p className="text-sm text-slate-500">Выручка</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(stats.total_amount)}</p>
            </div>
            <div className="p-5">
              <p className="text-sm text-slate-500">Средний чек</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(avgCheck)}</p>
            </div>
          </div>
        </Card>

        {/* Конверсия и работники */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <p className="text-sm text-slate-500">Конверсия</p>
            <div className="flex items-end gap-2 mt-2">
              <p className="text-4xl font-bold text-slate-900 tabular-nums">{conversion}</p>
              <p className="text-xl text-slate-400 pb-1">%</p>
            </div>
            <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-slate-900 rounded-full transition-all duration-700"
                style={{ width: `${conversion}%` }}
              />
            </div>
          </Card>
          <Card>
            <p className="text-sm text-slate-500">Работников</p>
            <p className="text-4xl font-bold text-slate-900 mt-2 tabular-nums">{stats.total_employees}</p>
            <p className="text-sm text-slate-400 mt-3">активных</p>
          </Card>
        </div>

        {/* Категории */}
        <Card padding={false} className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">По категориям</h3>
            <span className="text-xs text-slate-400">нажмите для деталей</span>
          </div>

          {Object.keys(stats.by_category).length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-12">Нет данных</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {Object.entries(stats.by_category)
                .sort(([, a], [, b]) => b - a)
                .map(([category, count], index) => {
                  const percentage = Math.round((count / totalCategories) * 100);
                  const barWidth = (count / maxCategoryCount) * 100;
                  const color = CATEGORY_COLORS[category] || 'bg-slate-400';

                  return (
                    <button
                      key={category}
                      onClick={() => setSelectedCategory(category)}
                      className="w-full px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors text-left animate-in fade-in slide-in-from-top-1"
                      style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'backwards' }}
                    >
                      <div className={`w-3 h-3 rounded-full ${color} flex-shrink-0`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-slate-900 capitalize">{category}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-400 tabular-nums">{percentage}%</span>
                            <span className="text-sm font-semibold text-slate-900 tabular-nums w-6 text-right">{count}</span>
                          </div>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${color} rounded-full transition-all duration-700`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
                    </button>
                  );
                })}
            </div>
          )}
        </Card>

        {/* Распределение */}
        {Object.keys(stats.by_category).length > 0 && (
          <Card>
            <p className="text-sm font-medium text-slate-900 mb-4">Распределение</p>
            <div className="flex h-3 rounded-full overflow-hidden">
              {Object.entries(stats.by_category)
                .sort(([, a], [, b]) => b - a)
                .map(([category, count]) => {
                  const width = (count / totalCategories) * 100;
                  const color = CATEGORY_COLORS[category] || 'bg-slate-400';
                  return (
                    <div
                      key={category}
                      className={`h-full ${color} first:rounded-l-full last:rounded-r-full transition-all duration-500`}
                      style={{ width: `${width}%` }}
                      title={`${category}: ${count}`}
                    />
                  );
                })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4">
              {Object.entries(stats.by_category)
                .sort(([, a], [, b]) => b - a)
                .map(([category, count]) => {
                  const color = CATEGORY_COLORS[category] || 'bg-slate-400';
                  const percentage = Math.round((count / totalCategories) * 100);
                  return (
                    <div key={category} className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
                      <span className="text-sm text-slate-600 capitalize">{category}</span>
                      <span className="text-xs text-slate-400">{percentage}%</span>
                    </div>
                  );
                })}
            </div>
          </Card>
        )}
      </div>

      {/* Модальное окно с заказами по категории */}
      <Modal
        isOpen={!!selectedCategory}
        onClose={() => setSelectedCategory(null)}
        title={selectedCategory || ''}
        subtitle={`${filteredOrders.length} заказов`}
      >
        <div className="space-y-2 max-h-[400px] overflow-auto">
          {filteredOrders.length === 0 ? (
            <p className="text-slate-400 text-center py-12">Нет заказов</p>
          ) : (
            filteredOrders.map((order) => {
              const employee = getEmployeeById(order.employee_id);
              return (
                <div
                  key={order.id}
                  className="p-4 bg-slate-50 rounded-lg"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {order.order_summary || 'Без описания'}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-sm text-slate-500">
                        {employee && (
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {employee.full_name}
                          </span>
                        )}
                        {order.created_at && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDate(order.created_at)}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="font-semibold text-slate-900 ml-4">
                      {formatCurrency(order.amount || 0)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Modal>
    </>
  );
}
