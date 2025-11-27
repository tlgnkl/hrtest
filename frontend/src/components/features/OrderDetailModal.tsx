/**
 * Модальное окно с деталями заказа.
 * Минималистичный дизайн в стиле shadcn/ui.
 */
import { Clock, User, FileText } from 'lucide-react';
import { Modal } from '../ui';
import { formatCurrency, formatDateTime } from '../../lib/utils';
import type { OrderResponse, Employee, RequestResponse } from '../../types';

interface OrderDetailModalProps {
  order: OrderResponse | null;
  onClose: () => void;
  getEmployeeById: (id: string) => Employee | undefined;
  getRequestById?: (id: string) => RequestResponse | undefined;
}

export function OrderDetailModal({
  order,
  onClose,
  getEmployeeById,
  getRequestById,
}: OrderDetailModalProps) {
  if (!order) return null;

  const employee = getEmployeeById(order.employee_id);
  const request = getRequestById?.(order.request_id);

  return (
    <Modal isOpen={!!order} onClose={onClose} title="Детали заказа">
      <div className="space-y-4">
        {/* Сумма */}
        <div className="p-4 bg-slate-50 rounded-lg">
          <p className="text-sm text-slate-500 mb-1">Сумма</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(order.amount || 0)}
          </p>
        </div>

        {/* Описание */}
        <div className="p-4 bg-slate-50 rounded-lg">
          <p className="text-sm text-slate-500 mb-1">Описание</p>
          <p className="text-slate-900">{order.order_summary || 'Нет описания'}</p>
        </div>

        {/* Исполнитель */}
        {employee && (
          <div className="p-4 bg-slate-50 rounded-lg">
            <p className="text-sm text-slate-500 mb-2">Исполнитель</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                <User className="w-5 h-5 text-slate-500" />
              </div>
              <div>
                <p className="font-medium text-slate-900">{employee.full_name}</p>
                <p className="text-sm text-slate-500">{employee.role || 'Специалист'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Оригинальная заявка */}
        {request && (
          <div className="p-4 bg-slate-50 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="w-4 h-4 text-slate-400" />
              <p className="text-sm text-slate-500">Оригинальная заявка</p>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{request.description}</p>
          </div>
        )}

        {/* Дата */}
        {order.created_at && (
          <div className="flex items-center gap-2 text-sm text-slate-400 pt-2">
            <Clock className="w-4 h-4" />
            <span>{formatDateTime(order.created_at)}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
