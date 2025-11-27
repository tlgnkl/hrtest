/**
 * Компонент табов навигации.
 */
import { Send, ShoppingCart, BarChart3 } from 'lucide-react';
import type { TabType } from '../../types';

interface TabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  ordersCount?: number;
}

export function Tabs({ activeTab, onTabChange, ordersCount }: TabsProps) {
  const tabs: { id: TabType; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'form', label: 'Новая заявка', icon: <Send className="w-4 h-4" /> },
    { id: 'orders', label: 'Заказы', icon: <ShoppingCart className="w-4 h-4" />, count: ordersCount },
    { id: 'stats', label: 'Статистика', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <div className="flex gap-2 mb-6">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
            activeTab === tab.id
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {tab.icon}
          {tab.label}
          {tab.count !== undefined && ` (${tab.count})`}
        </button>
      ))}
    </div>
  );
}
