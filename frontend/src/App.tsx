/**
 * Главный компонент приложения.
 */
import { useState } from 'react';
import { useAppData } from './hooks/useAppData';
import { Header, Tabs, Sidebar } from './components/layout';
import { RequestForm, OrdersList, StatsPanel } from './components/features';
import type { TabType } from './types';

function App() {
  const [activeTab, setActiveTab] = useState<TabType>('form');

  const {
    stats,
    employees,
    orders,
    llmConfigured,
    lastUpdated,
    isLoading,
    refresh,
    getEmployeeById,
    getRequestById,
  } = useAppData();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <Header llmConfigured={llmConfigured} />

      <main className="max-w-6xl mx-auto px-4 py-8">
        <Tabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          ordersCount={stats?.total_orders}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {activeTab === 'form' && <RequestForm onSuccess={refresh} />}

            {activeTab === 'orders' && (
              <OrdersList
                orders={orders}
                totalCount={stats?.total_orders || 0}
                isLoading={isLoading}
                lastUpdated={lastUpdated}
                onRefresh={refresh}
                getEmployeeById={getEmployeeById}
                getRequestById={getRequestById}
              />
            )}

            {activeTab === 'stats' && stats && (
              <StatsPanel
                stats={stats}
                orders={orders}
                getEmployeeById={getEmployeeById}
              />
            )}
          </div>

          {/* Sidebar */}
          <Sidebar
            employees={employees}
            stats={stats}
            orders={orders}
            getEmployeeById={getEmployeeById}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
