/**
 * Утилиты.
 */

/**
 * Форматирует число как валюту.
 */
export function formatCurrency(amount: number): string {
  return amount.toLocaleString('ru-RU') + ' ₽';
}

/**
 * Форматирует дату.
 */
export function formatDate(date: string | null): string {
  if (!date) return '';
  return new Date(date).toLocaleDateString('ru-RU');
}

/**
 * Форматирует дату и время.
 */
export function formatDateTime(date: string | null): string {
  if (!date) return '';
  return new Date(date).toLocaleString('ru-RU');
}

/**
 * Обрезает строку до указанной длины.
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + '...';
}
