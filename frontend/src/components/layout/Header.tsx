/**
 * Компонент шапки приложения.
 */
import { FileText, Sparkles, AlertCircle } from 'lucide-react';

interface HeaderProps {
  llmConfigured: boolean;
}

export function Header({ llmConfigured }: HeaderProps) {
  return (
    <header className="bg-white shadow-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">HR Test</h1>
              <p className="text-sm text-slate-500">Система обработки заявок</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {llmConfigured ? (
              <span className="flex items-center gap-1 text-sm text-green-600 bg-green-50 px-3 py-1 rounded-full">
                <Sparkles className="w-4 h-4" />
                AI включён
              </span>
            ) : (
              <span className="flex items-center gap-1 text-sm text-orange-600 bg-orange-50 px-3 py-1 rounded-full">
                <AlertCircle className="w-4 h-4" />
                AI выключен
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
