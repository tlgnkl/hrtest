/**
 * Форма создания заявки с AI-интеграцией.
 * AI помогает формулировать заявку в реальном времени.
 */
import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles, 
  Lightbulb,
  Clock,
  ArrowRight,
  Loader2,
  DollarSign,
  User,
  Zap
} from 'lucide-react';
import { Card, Button, PriorityBadge } from '../ui';
import { api } from '../../lib/api';
import { formatCurrency } from '../../lib/utils';
import type { ProcessRequestResponse } from '../../types';

interface RequestFormProps {
  onSuccess: () => void;
}

// Категории услуг
const CATEGORIES = [
  { id: 'audit', name: 'Аудит', keywords: ['аудит', 'проверка', 'ревизия'], icon: '📊', basePrice: 50000 },
  { id: 'taxes', name: 'Налоги', keywords: ['налог', 'ндс', 'ндфл', 'декларация', 'отчёт'], icon: '📋', basePrice: 15000 },
  { id: 'registration', name: 'Регистрация', keywords: ['регистрац', 'открыть', 'ооо', 'ип', 'оквэд'], icon: '📝', basePrice: 20000 },
  { id: 'restoration', name: 'Восстановление', keywords: ['восстановлен', 'утрачен', 'потерян'], icon: '🔄', basePrice: 35000 },
  { id: 'consultation', name: 'Консультация', keywords: ['консультац', 'подскаж', 'вопрос', 'помоги'], icon: '💬', basePrice: 5000 },
];

// Примеры заявок
const EXAMPLES = [
  { text: 'Нужен аудит бухгалтерии за 2024 год', category: 'audit' },
  { text: 'Помогите с декларацией по НДС', category: 'taxes' },
  { text: 'Хочу открыть ООО', category: 'registration' },
  { text: 'Восстановить учёт за 2 года', category: 'restoration' },
  { text: 'Консультация по налогам для ИП', category: 'consultation' },
];

// Уточняющие вопросы
const QUESTIONS: Record<string, string[]> = {
  audit: ['За какой период?', 'Какой оборот компании?', 'Обязательный или добровольный?'],
  taxes: ['Какая система налогообложения?', 'За какой период?', 'Есть ли ВЭД?'],
  registration: ['ООО или ИП?', 'Сколько учредителей?', 'Какой вид деятельности?'],
  restoration: ['За какой период?', 'Что сохранилось?', 'Были ли проверки?'],
  consultation: ['По какой теме?', 'Нужен письменный ответ?', 'Есть срочность?'],
};

export function RequestForm({ onSuccess }: RequestFormProps) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessRequestResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [typingText, setTypingText] = useState('');
  const analyzeTimeout = useRef<ReturnType<typeof setTimeout>>();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Определяем категорию
  const detectedCategory = useMemo(() => {
    const lower = message.toLowerCase();
    return CATEGORIES.find(cat => cat.keywords.some(kw => lower.includes(kw))) || null;
  }, [message]);

  // Определяем приоритет (ИСПРАВЛЕНО: проверяем "не срочно" ПЕРВЫМ)
  const detectedPriority = useMemo(() => {
    const lower = message.toLowerCase();
    // Сначала проверяем низкий приоритет
    if (lower.includes('не срочно') || lower.includes('не горит') || lower.includes('когда будет время') || lower.includes('без спешки')) {
      return { level: 'low', label: 'Не срочно', color: 'text-emerald-600 bg-emerald-50' };
    }
    // Потом высокий
    if (lower.includes('срочно') || lower.includes('срок') || lower.includes('быстро') || lower.includes('горит') || lower.includes('asap')) {
      return { level: 'high', label: 'Срочно', color: 'text-rose-600 bg-rose-50' };
    }
    return { level: 'medium', label: 'Обычный', color: 'text-slate-500 bg-slate-50' };
  }, [message]);

  // Примерная стоимость с анализом деталей
  const estimatedPrice = useMemo(() => {
    if (!detectedCategory) return null;
    let price = detectedCategory.basePrice;
    let complexity = 1; // множитель сложности
    
    const lower = message.toLowerCase();
    
    // Анализируем сложность по ключевым словам
    if (lower.includes('50+') || lower.includes('сотрудников') || /\d{3,}/.test(lower)) {
      complexity += 0.3; // Большая компания
    }
    if (lower.includes('млн') || /\d{7,}/.test(lower)) {
      complexity += 0.4; // Большой оборот
    }
    if (lower.includes('баксы') || lower.includes('доллар') || lower.includes('евро') || lower.includes('валют')) {
      complexity += 0.2; // Валютные операции
    }
    if (lower.includes('восстановлен') || lower.includes('утрачено')) {
      complexity += 0.5; // Восстановление — сложнее
    }
    if (lower.includes('проверк') || lower.includes('фнс')) {
      complexity += 0.3; // Срочность из-за проверки
    }
    if (lower.includes('2 года') || lower.includes('за 2') || lower.includes('за два')) {
      complexity += 0.2; // Несколько лет работы
    }
    
    price = price * complexity;
    
    // Применяем приоритет
    if (detectedPriority.level === 'high') price *= 1.3;
    if (detectedPriority.level === 'low') price *= 0.85;
    
    // Меньше случайности — более предсказуемо
    const variance = price * 0.1;
    return { 
      min: Math.round(price - variance), 
      max: Math.round(price + variance),
      complexity: Math.round(complexity * 100) / 100
    };
  }, [detectedCategory, detectedPriority, message]);

  // Прогресс заполнения
  const fillProgress = useMemo(() => {
    let score = 0;
    if (message.length > 10) score += 25;
    if (message.length > 30) score += 15;
    if (message.length > 60) score += 10;
    if (detectedCategory) score += 25;
    if (message.match(/\d{4}/)) score += 10; // год
    if (message.match(/ооо|ип|оао/i)) score += 10; // тип компании
    if (detectedPriority.level !== 'medium') score += 5;
    return Math.min(score, 100);
  }, [message, detectedCategory, detectedPriority]);

  // Релевантные вопросы с умным фильтром
  const relevantQuestions = useMemo(() => {
    if (!detectedCategory || message.length < 15) return [];
    const lower = message.toLowerCase();
    const qs = QUESTIONS[detectedCategory.id] || [];
    
    return qs.filter(q => {
      // Проверяем, есть ли ответы на этот вопрос в тексте
      const questionLower = q.toLowerCase();
      
      // Для "ООО или ИП?" — проверяем наличие ООО, ИП, ОАО, ЗАО
      if (questionLower.includes('ооо') || questionLower.includes('ип')) {
        return !(lower.includes('ооо') || lower.includes('ип') || lower.includes('оао') || lower.includes('зао'));
      }
      
      // Для "Сколько учредителей?" — проверяем числа и слова типа "один", "два", "трое"
      if (questionLower.includes('учредител')) {
        const hasNumbers = /\d+/.test(lower);
        const hasWords = /один|два|три|четыре|пять|шесть|семь|восемь|девять|десять|одного|двух|трёх|четырёх|пяти|шести|семи|восьми|девяти|десяти|учредител/i.test(lower);
        return !(hasNumbers || hasWords);
      }
      
      // Для "За какой период?" — проверяем годы и слова типа "год", "период"
      if (questionLower.includes('период')) {
        const hasYear = /\d{4}|20\d{2}|19\d{2}/.test(lower);
        const hasPeriodWords = /год|период|месяц|квартал|полугодие/i.test(lower);
        return !(hasYear || hasPeriodWords);
      }
      
      // Для "Какой оборот компании?" — проверяем числа с рублями/млн/тыс
      if (questionLower.includes('оборот')) {
        const hasAmount = /\d+\s*(млн|тыс|рублей|руб|₽|млн\.|тыс\.|k|m)/i.test(lower);
        const hasNumber = /\d{6,}/.test(lower); // 6+ цифр подряд
        return !(hasAmount || hasNumber);
      }
      
      // Для "Какая система налогообложения?" — проверяем ОСНО, УСН, ЕНВД и т.д.
      if (questionLower.includes('налогообложени')) {
        return !(
          /осно|усн|енвд|есн|пск|патент|упрощён|общая|специальн/i.test(lower)
        );
      }
      
      // Для "Какой вид деятельности?" — проверяем слова типа "деятельность", "оквэд", "сфера"
      if (questionLower.includes('деятельност')) {
        return !(
          /деятельност|оквэд|сфера|торговля|услуги|производств|консультац|консалтинг|аудит|бухгалтерия/i.test(lower)
        );
      }
      
      // Для "Обязательный или добровольный?" — проверяем эти слова
      if (questionLower.includes('обязательн')) {
        return !(
          /обязательн|добровольн|инициативн|обязатель|добровол/i.test(lower)
        );
      }
      
      // Для "Есть ли ВЭД?" — проверяем ВЭД, внешнеэкономический
      if (questionLower.includes('вэд')) {
        return !(
          /вэд|внешнеэкономич|экспорт|импорт|иностранн|валют|баксы|доллар|евро|иностран/i.test(lower)
        );
      }
      
      // Для "Были ли проверки?" — проверяем слова типа "проверка", "ФНС", "налоговая"
      if (questionLower.includes('проверк')) {
        return !(
          /проверк|фнс|налоговая|аудит|ревизия|инспекция/i.test(lower)
        );
      }
      
      // Для "Что сохранилось?" — проверяем слова типа "документ", "сохранилось", "потеряно"
      if (questionLower.includes('сохранилось')) {
        return !(
          /сохранилось|потеряно|утрачено|документ|первичн|учёт|бухгалтерия/i.test(lower)
        );
      }
      
      // Для "Нужен письменный ответ?" — проверяем слова типа "письменн", "устно", "консультация"
      if (questionLower.includes('письменн')) {
        return !(
          /письменн|устно|консультац|ответ|рекомендация/i.test(lower)
        );
      }
      
      // Для "Есть ли срочность?" — проверяем слова типа "срочно", "срок", "когда"
      if (questionLower.includes('срочност')) {
        return !(
          /срочно|срок|быстро|когда|горит|asap|срочн/i.test(lower)
        );
      }
      
      // По умолчанию — показываем вопрос
      return true;
    }).slice(0, 2);
  }, [detectedCategory, message]);

  // AI подсказка
  const aiTip = useMemo(() => {
    if (message.length < 5) return null;
    const lower = message.toLowerCase();
    if (lower.includes('помогите') || lower.includes('нужно')) {
      return 'Добавьте детали: период, объём, особенности';
    }
    if (detectedCategory && message.length < 40) {
      return `Уточните детали для более точной оценки`;
    }
    if (fillProgress < 50 && message.length > 20) {
      return 'Укажите период или год для точной оценки';
    }
    return null;
  }, [message, detectedCategory, fillProgress]);

  // Эффект "анализа" с debounce
  useEffect(() => {
    if (message.length > 5) {
      setIsAnalyzing(true);
      if (analyzeTimeout.current) clearTimeout(analyzeTimeout.current);
      analyzeTimeout.current = setTimeout(() => {
        setIsAnalyzing(false);
      }, 600);
    }
    return () => {
      if (analyzeTimeout.current) clearTimeout(analyzeTimeout.current);
    };
  }, [message]);

  // Применить пример с эффектом печати
  const applyExample = useCallback((text: string) => {
    setMessage('');
    setTypingText(text);
  }, []);

  // Эффект печати
  useEffect(() => {
    if (!typingText) return;
    let i = 0;
    const interval = setInterval(() => {
      if (i < typingText.length) {
        setMessage(prev => prev + typingText[i]);
        i++;
      } else {
        clearInterval(interval);
        setTypingText('');
        textareaRef.current?.focus();
      }
    }, 30);
    return () => clearInterval(interval);
  }, [typingText]);

  // Добавить ответ на вопрос
  const addToMessage = useCallback((addition: string) => {
    setMessage(prev => {
      const separator = prev.endsWith('.') || prev.endsWith('!') || prev.endsWith('?') ? ' ' : '. ';
      return prev + separator + addition;
    });
    textareaRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || message.length < 10) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await api.createRequest(message);
      setResult(response);
      setMessage('');
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка при отправке');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Форма */}
      <Card padding={false} className="overflow-hidden">
        {/* Заголовок с индикатором AI */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Новая заявка</h2>
          <div className={`flex items-center gap-1.5 text-xs transition-colors ${isAnalyzing ? 'text-violet-500' : 'text-slate-400'}`}>
            {isAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isAnalyzing ? 'Анализирую...' : 'AI-помощник'}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5">
            {/* Textarea */}
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Опишите задачу — AI подскажет и оценит стоимость..."
                className="w-full h-32 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-slate-900 resize-none text-slate-900 placeholder:text-slate-400 transition-shadow"
                disabled={loading || !!typingText}
              />
            </div>

            {/* AI-панель анализа */}
            {message.length > 5 && (
              <div className="mt-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                {/* Прогресс + теги */}
                <div className="flex items-center gap-3">
                  {/* Прогресс-бар */}
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-slate-400">Детализация заявки</span>
                      <span className="text-xs font-medium text-slate-600 tabular-nums">{fillProgress}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-slate-400 to-slate-600 rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${fillProgress}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Категория + приоритет + цена */}
                <div className="flex flex-wrap items-center gap-2">
                  {detectedCategory && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-lg text-sm text-slate-700 animate-in fade-in zoom-in-95 duration-200">
                      <span>{detectedCategory.icon}</span>
                      {detectedCategory.name}
                    </span>
                  )}
                  
                  {message.length > 10 && (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-medium animate-in fade-in zoom-in-95 duration-200 ${detectedPriority.color}`}>
                      <Clock className="w-3.5 h-3.5" />
                      {detectedPriority.label}
                    </span>
                  )}

                  {estimatedPrice && (
                    <span 
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium animate-in fade-in zoom-in-95 duration-200 cursor-help"
                      title={`Сложность: ${estimatedPrice.complexity}x от базовой цены`}
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      ~{formatCurrency(estimatedPrice.min)} — {formatCurrency(estimatedPrice.max)}
                    </span>
                  )}
                  
                  {isAnalyzing && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-violet-500 text-sm">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span className="animate-pulse">оценка...</span>
                    </span>
                  )}
                </div>

                {/* AI подсказка */}
                {aiTip && !isAnalyzing && (
                  <div className="flex items-start gap-2 p-3 bg-amber-50/50 border border-amber-100 rounded-lg animate-in fade-in slide-in-from-top-1 duration-300">
                    <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-700">{aiTip}</p>
                  </div>
                )}

                {/* Уточняющие вопросы */}
                {relevantQuestions.length > 0 && !isAnalyzing && (
                  <div className="animate-in fade-in slide-in-from-top-1 duration-300">
                    <p className="text-xs text-slate-400 mb-2 flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      Быстрые уточнения:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {relevantQuestions.map((q, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            const answer = prompt(q);
                            if (answer) addToMessage(answer);
                          }}
                          className="text-sm text-slate-600 bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 group"
                        >
                          {q}
                          <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Футер формы */}
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 tabular-nums">{message.length}</span>
              {fillProgress >= 70 && (
                <span className="text-xs text-emerald-600 flex items-center gap-1 animate-in fade-in">
                  <CheckCircle2 className="w-3 h-3" />
                  Готово к отправке
                </span>
              )}
            </div>
            <Button
              type="submit"
              loading={loading}
              disabled={!message.trim() || message.length < 10}
              icon={loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            >
              {loading ? 'Обрабатываю...' : 'Отправить'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Примеры — минималистичный стиль */}
      {!message && !result && (
        <Card padding={false} className="overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="px-5 py-3 border-b border-slate-100">
            <p className="text-sm text-slate-500">Или начните с примера:</p>
          </div>
          <div className="divide-y divide-slate-100">
            {EXAMPLES.map((ex, i) => {
              const cat = CATEGORIES.find(c => c.id === ex.category);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => applyExample(ex.text)}
                  className="w-full px-5 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left group"
                >
                  <span className="text-lg">{cat?.icon}</span>
                  <span className="flex-1 text-sm text-slate-700">{ex.text}</span>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Ошибка */}
      {error && (
        <Card className="bg-red-50 border-red-100 animate-in fade-in shake duration-300">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <div>
              <p className="font-medium text-red-800">Не удалось отправить</p>
              <p className="text-sm text-red-600 mt-1">{error}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Результат */}
      {result && (
        <Card className="bg-emerald-50 border-emerald-100 animate-in fade-in slide-in-from-bottom-3 duration-500">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 animate-in zoom-in duration-300">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-emerald-800 text-lg">{result.message}</p>
              <p className="text-sm text-emerald-600 mt-1">AI обработал заявку и назначил исполнителя</p>

              <div className="mt-4 p-4 bg-white rounded-xl border border-emerald-200 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">Категория</p>
                    <p className="font-medium text-slate-900">{result.analysis.category}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">Приоритет</p>
                    <PriorityBadge priority={result.analysis.priority} />
                  </div>
                </div>
                
                <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                    <User className="w-5 h-5 text-slate-500" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-slate-400">Исполнитель</p>
                    <p className="font-medium text-slate-900">{result.employee.full_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Стоимость</p>
                    <p className="font-bold text-slate-900">{formatCurrency(result.order.amount || 0)}</p>
                  </div>
                </div>
                
                <div>
                  <p className="text-xs text-slate-400 mb-1">AI-резюме</p>
                  <p className="text-sm text-slate-700">{result.analysis.summary}</p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
