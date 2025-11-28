/**
 * Константы приложения.
 */
import type { Priority } from '../types';

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-red-100 text-red-800',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
};

export const EXAMPLE_MESSAGES = [
  "Нужен полный аудит бухгалтерии за 2024 год, компания ООО 'Рога и Копыта', срочно!",
  "Подскажите по налогам для ИП на упрощёнке, какие отчёты сдавать в январе?",
  "Хотим открыть ООО, нужна консультация по регистрации и выбору системы налогообложения",
  "Требуется восстановление бухгалтерского учёта за последние 2 года",
];

export const AUTO_REFRESH_INTERVAL = 30000; // 30 секунд
