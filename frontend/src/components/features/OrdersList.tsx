/**
 * Список заказов.
 */
import { useState } from 'react';
import { RefreshCw, ShoppingCart, User, Clock, ChevronRight, Loader2 } from 'lucide-react';
import { Card } from '../ui';
import { OrderDetailModal } from './OrderDetailModal';
import { formatCurrency, formatDate } from '../../lib/utils';
import type { OrderResponse, Employee, RequestResponse } from '../../types';

interface OrdersListProps {
  orders: OrderResponse[];
  totalCount: number;
  isLoading: boolean;
  lastUpdated: Date | null;
  onRefresh: () => void;
  getEmployeeById: (id: string) => Employee | undefined;
  getRequestById: (id: string) => RequestResponse | undefined;
}

export function OrdersList({
  orders,
  totalCount,
  isLoading,
  lastUpdated,
  onRefresh,
  getEmployeeById,
  getRequestById,
}: OrdersListProps) {
  const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);

  return (
    <>
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Заказы <span className="text-slate-400 font-normal">({totalCount})</span>
          </h2>
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {isLoading && orders.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Заказов пока нет</p>
            <p className="text-sm text-slate-400 mt-1">Создайте первую заявку</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const employee = getEmployeeById(order.employee_id);
              return (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className="p-4 bg-slate-50 rounded-lg border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 cursor-pointer transition-all group"
                >
                  <div className="flex items-start justify-between">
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
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(order.amount || 0)}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 transition-colors" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {lastUpdated && (
          <p className="text-xs text-slate-400 mt-4 text-center">
            Обновлено: {lastUpdated.toLocaleTimeString('ru-RU')}
          </p>
        )}
      </Card>

      {/* Модальное окно с деталями заказа */}
      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        getEmployeeById={getEmployeeById}
        getRequestById={getRequestById}
      />
    </>
  );
}
