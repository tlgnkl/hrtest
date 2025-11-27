# HR Test

Система обработки заявок на консалтинговые услуги. Клиент пишет что ему нужно в свободной форме, система анализирует текст через LLM, назначает исполнителя, создаёт заказ с расчётом стоимости.

Стек: FastAPI + React + TypeScript + Supabase + DeepSeek (через OpenRouter).

---

## Оглавление

1. [Быстрый старт](#быстрый-старт)
2. [Как это работает](#как-это-работает)
3. [Бэкенд](#бэкенд)
4. [Фронтенд](#фронтенд)
5. [База данных](#база-данных)
6. [API](#api)
7. [Тесты](#тесты)
8. [Конфигурация](#конфигурация)
9. [Что можно улучшить](#что-можно-улучшить)

---

## Быстрый старт

```bash
# Бэкенд
cd backend
cp ../.env.example ../.env  # заполнить SUPABASE_URL и SUPABASE_KEY
pip install -r requirements.txt
python main.py

# Фронтенд (в другом терминале)
cd frontend
npm install
npm run dev
```

Бэкенд: http://localhost:8000/docs  
Фронтенд: http://localhost:5173

---

## Как это работает

Основной сценарий — создание заявки. Пользователь вводит текст вроде "нужен аудит бухгалтерии за 2024 год, срочно". Дальше:

1. Фронтенд отправляет POST на `/api/requests` с текстом
2. Бэкенд отправляет текст в DeepSeek через OpenRouter
3. LLM возвращает структурированный ответ: категория (аудит), приоритет (high), оценка часов (40)
4. Система выбирает исполнителя из пула активных сотрудников
5. Создаётся запись в таблице `requests`
6. Создаётся связанный заказ в таблице `orders` с расчётом стоимости (часы × ставка)
7. Фронтенд получает полный ответ и показывает результат

Если LLM недоступен — не страшно. Есть fallback-анализ на ключевых словах: видит "аудит" в тексте — ставит категорию "аудит", видит "срочно" — ставит высокий приоритет. Менее точно, но система не падает.

---

## Бэкенд

### Структура

```
backend/
├── main.py              # Точка входа, CORS, lifespan
├── config.py            # Конфигурация, валидация env
├── categories.py        # Категории услуг
├── models.py            # Pydantic-схемы
├── routes/
│   ├── __init__.py
│   ├── requests.py      # Заявки, заказы, статистика
│   └── employees.py     # Сотрудники
├── services/
│   ├── __init__.py
│   ├── supabase.py      # Работа с базой
│   ├── llm.py           # Работа с OpenRouter
│   └── assignment.py    # Назначение исполнителей
└── tests/
    ├── test_api.py
    ├── test_models.py
    └── test_services.py
```

### Слои

Код разделён на три слоя:

**routes/** — HTTP-обработчики. Принимают запрос, валидируют через Pydantic, вызывают сервисы, формируют ответ. Не содержат бизнес-логики.

**services/** — бизнес-логика. Каждый сервис отвечает за свою область: `supabase.py` работает с базой, `llm.py` — с OpenRouter, `assignment.py` — распределяет заявки между сотрудниками. Сервисы не знают про HTTP.

**models.py** — Pydantic-модели для валидации входящих данных и сериализации ответов.

### main.py

Точка входа. Создаёт FastAPI-приложение, подключает роутеры, настраивает CORS и lifespan.

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # При завершении закрываем HTTP-клиенты
    await llm_service.close()
    await supabase_service.close()
```

Lifespan нужен для корректного закрытия httpx-клиентов. Без этого при горячей перезагрузке могут оставаться висящие соединения.

### config.py

Все настройки в одном месте. Обязательные переменные (SUPABASE_URL, SUPABASE_KEY) валидируются при старте — если не заданы, приложение падает сразу с понятной ошибкой, а не в рантайме.

```python
def _get_required_env(key: str) -> str:
    value = os.getenv(key)
    if not value:
        raise ConfigError(f"Переменная {key} не задана...")
    return value
```

Бизнес-константы тоже здесь: ставка за час (HOURLY_RATE), лимиты запросов (MAX_QUERY_LIMIT). Не размазаны по коду.

### categories.py

Единый источник категорий услуг. Определяет названия, ключевые слова для детекции, дефолтные часы и приоритеты.

```python
CATEGORIES = {
    "аудит": {
        "keywords": ["аудит", "проверка", "ревизия"],
        "default_hours": 40,
        "priority": "high",
    },
    "налоги": {
        "keywords": ["налог", "ндс", "ндфл", "декларация"],
        "default_hours": 8,
        "priority": "medium",
    },
    # ...
}
```

Используется в LLM-промпте, в fallback-анализе, в статистике. Одно место — меньше рассинхрона.

### services/supabase.py

Работа с Supabase через REST API. Все методы асинхронные.

```python
async def get_active_employees(self) -> List[dict]:
    response = await self.client.get(
        f"{self.base_url}/employees",
        params={"status": "eq.active"}
    )
    response.raise_for_status()
    return response.json()
```

HTTP-клиент создаётся лениво и переиспользуется (connection pooling). Таймаут 10 секунд.

Метод `get_stats()` делает три параллельных запроса через `asyncio.gather` — быстрее, чем последовательно.

### services/llm.py

Работа с DeepSeek через OpenRouter. Отправляет промпт, парсит JSON из ответа.

Промпт просит LLM вернуть JSON с полями: category, summary, priority, estimated_hours. Температура 0.3 — хотим предсказуемые ответы, не креатив.

```python
async def analyze_message(self, message: str) -> LLMAnalysis:
    if not self.is_configured:
        return self._fallback_analysis(message)
    
    try:
        response = await self.client.post(self.url, headers=headers, json=payload)
        # парсим JSON из ответа
        return LLMAnalysis(...)
    except Exception:
        return self._fallback_analysis(message)
```

Если LLM не настроен или упал — возвращаем fallback. Система продолжает работать.

Fallback-анализ простой: ищем ключевые слова в тексте. Видим "аудит" — категория "аудит". Видим "срочно" — приоритет high. Не идеально, но лучше чем ничего.

### services/assignment.py

Назначение исполнителей. Две стратегии: random и round-robin.

Round-robin сохраняет состояние в файл. После рестарта сервера продолжает с того же места. Файловая блокировка (filelock) защищает от race conditions.

```python
lock = FileLock(str(self._lock_file), timeout=5)
with lock:
    state = self._read_state()
    # выбираем следующего
    self._write_state({"last_employee_id": selected["id"]})
```

Для прода лучше хранить в Redis или в базе, но для демо — достаточно.

### routes/requests.py

Главный роутер. Обрабатывает создание заявок, получение списков, статистику.

POST `/api/requests` — основной эндпоинт. Принимает текст, возвращает полный результат обработки: созданную заявку, заказ, назначенного сотрудника, результат анализа.

```python
@router.post("/requests", response_model=ProcessRequestResponse)
async def create_request(data: RequestCreate):
    analysis = await llm_service.analyze_message(data.message)
    employees = await supabase_service.get_active_employees()
    employee = assignment_service.assign(employees, strategy="random")
    request_data = await supabase_service.create_request(data.message)
    order_data = await supabase_service.create_order(...)
    return ProcessRequestResponse(...)
```

GET-эндпоинты используют Query-параметры с валидацией:

```python
limit: int = Query(default=50, ge=1, le=1000)
```

Нельзя запросить limit=999999 и положить базу.

### models.py

Pydantic-модели. Валидация на входе, сериализация на выходе.

```python
class RequestCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)

class LLMAnalysis(BaseModel):
    category: str
    summary: str
    priority: Priority = Priority.MEDIUM
    estimated_hours: int = 1

class ProcessRequestResponse(BaseModel):
    request: RequestResponse
    order: OrderResponse
    employee: Employee
    analysis: LLMAnalysis
    message: str = "Заявка успешно обработана"
```

Priority — это Enum. Не строка, а конкретный набор значений (low, medium, high).

---

## Фронтенд

### Структура

```
frontend/src/
├── App.tsx              # Корневой компонент
├── main.tsx             # Точка входа
├── index.css            # Глобальные стили, анимации
├── components/
│   ├── ui/              # Базовые компоненты
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Modal.tsx
│   │   └── Badge.tsx
│   ├── layout/          # Структура страницы
│   │   ├── Header.tsx
│   │   ├── Sidebar.tsx
│   │   └── Tabs.tsx
│   └── features/        # Бизнес-компоненты
│       ├── RequestForm.tsx
│       ├── OrdersList.tsx
│       ├── OrderDetailModal.tsx
│       └── StatsPanel.tsx
├── hooks/
│   └── useAppData.ts    # Централизованное состояние
├── lib/
│   ├── api.ts           # API-клиент
│   ├── constants.ts     # Константы
│   └── utils.ts         # Утилиты
└── types/
    └── index.ts         # TypeScript типы
```

### Компоненты

Три уровня:

**ui/** — примитивы без бизнес-логики. Button, Card, Modal, Badge. Принимают пропсы, рендерят UI. Можно переиспользовать где угодно.

**layout/** — структура страницы. Header показывает статус LLM. Tabs переключает вкладки. Sidebar показывает сводку и последние заказы.

**features/** — бизнес-компоненты. Знают про предметную область, работают с данными.

### RequestForm.tsx

Форма создания заявки. Самый сложный компонент, около 550 строк.

Что умеет:
- Определяет категорию по мере ввода (ищет ключевые слова)
- Определяет приоритет ("срочно" → high, "не срочно" → low)
- Показывает примерную стоимость на основе категории и сложности
- Показывает прогресс заполнения (чем больше деталей — тем выше процент)
- Предлагает уточняющие вопросы в зависимости от категории
- Показывает примеры заявок для быстрого старта
- Эффект печати при выборе примера

```typescript
const detectedCategory = useMemo(() => {
  const lower = message.toLowerCase();
  return CATEGORIES.find(cat => 
    cat.keywords.some(kw => lower.includes(kw))
  ) || null;
}, [message]);
```

Всё это — локальный анализ на фронте, до отправки на сервер. Помогает пользователю сформулировать заявку.

### useAppData.ts

Кастомный хук для управления состоянием. Загружает все данные при старте, обновляет каждые 30 секунд.

```typescript
const loadData = useCallback(async (showLoading = true) => {
  const [statsData, employeesData, ordersData, requestsData, health] = 
    await Promise.all([
      api.getStats(),
      api.getEmployees(),
      api.getOrders(),
      api.getRequests(),
      api.getHealth(),
    ]);
  // ...
}, []);
```

Параллельная загрузка через Promise.all — быстрее, чем последовательно.

Хук предоставляет хелперы `getEmployeeById` и `getRequestById` — чтобы компоненты могли получить связанные данные по ID.

### api.ts

Типизированный API-клиент. Простой класс с методами для каждого эндпоинта.

```typescript
class ApiClient {
  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`/api${endpoint}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
      throw new Error(error.detail);
    }
    return response.json();
  }

  async createRequest(message: string): Promise<ProcessRequestResponse> {
    return this.request('/requests', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }
  // ...
}
```

Никаких axios, React Query и прочего. Для этого масштаба — избыточно.

### Стили

Tailwind CSS. Компоненты стилизованы inline-классами. Глобальные стили и анимации — в index.css.

```css
@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.animate-in {
  animation-duration: 200ms;
  animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}
```

Дизайн минималистичный, вдохновлён shadcn/ui. Приглушённые цвета, плавные анимации.

### Vite

Сборщик и dev-сервер. Конфиг настраивает прокси для API:

```typescript
server: {
  proxy: {
    '/api': { target: 'http://localhost:8000' },
    '/health': { target: 'http://localhost:8000' },
  }
}
```

В dev-режиме запросы к /api проксируются на бэкенд. Не нужно думать про CORS.

---

## База данных

Supabase (PostgreSQL). Три таблицы:

**employees** — сотрудники
- id (uuid, PK)
- full_name (text)
- role (text, nullable)
- status (text, default 'active')
- created_at (timestamp)

**requests** — заявки
- id (uuid, PK)
- description (text)
- created_at (timestamp)

**orders** — заказы
- id (uuid, PK)
- request_id (uuid, FK → requests)
- employee_id (uuid, FK → employees)
- order_summary (text, nullable)
- amount (numeric, nullable)
- created_at (timestamp)

Связи: order → request (1:1), order → employee (N:1).

Работаем через REST API Supabase, не через клиентскую библиотеку. Это просто HTTP-запросы с фильтрами в query-параметрах.

---

## API

### Эндпоинты

| Метод | Путь | Описание |
|-------|------|----------|
| GET | / | Информация о сервисе |
| GET | /health | Статус сервиса, LLM, базы |
| POST | /api/requests | Создать заявку |
| GET | /api/requests | Список заявок |
| GET | /api/orders | Список заказов |
| GET | /api/employees | Список сотрудников |
| GET | /api/stats | Статистика |
| GET | /api/categories | Категории услуг |

### POST /api/requests

Основной эндпоинт. Принимает текст заявки, возвращает полный результат.

**Запрос:**
```json
{
  "message": "Нужен аудит бухгалтерии за 2024 год, срочно"
}
```

**Ответ:**
```json
{
  "request": {
    "id": "uuid",
    "description": "Нужен аудит бухгалтерии за 2024 год, срочно",
    "created_at": "2024-01-15T10:30:00Z"
  },
  "order": {
    "id": "uuid",
    "request_id": "uuid",
    "employee_id": "uuid",
    "order_summary": "Аудит бухгалтерии ООО за 2024 год",
    "amount": 200000,
    "created_at": "2024-01-15T10:30:00Z"
  },
  "employee": {
    "id": "uuid",
    "full_name": "Иванов Иван",
    "role": "Аудитор",
    "status": "active"
  },
  "analysis": {
    "category": "аудит",
    "summary": "Аудит бухгалтерии ООО за 2024 год",
    "priority": "high",
    "estimated_hours": 40
  },
  "message": "Заявка успешно обработана"
}
```

### GET /api/stats

Агрегированная статистика.

```json
{
  "total_requests": 150,
  "total_orders": 142,
  "total_employees": 5,
  "total_amount": 2850000,
  "by_category": {
    "аудит": 45,
    "налоги": 38,
    "консультация": 59
  }
}
```

---

## Тесты

```bash
cd backend
pytest
```

Три файла:

**test_api.py** — интеграционные тесты эндпоинтов. Используют TestClient из FastAPI, мокают сервисы.

**test_models.py** — тесты Pydantic-моделей. Валидация, дефолтные значения, edge cases.

**test_services.py** — тесты бизнес-логики. LLM-анализ, назначение исполнителей.

Моки для async-методов через AsyncMock:

```python
mock_supabase.get_active_employees = AsyncMock(return_value=[
    {"id": "1", "full_name": "Иван", "status": "active"}
])
```

---

## Конфигурация

### Переменные окружения

| Переменная | Обязательная | По умолчанию | Описание |
|------------|--------------|--------------|----------|
| SUPABASE_URL | да | — | URL REST API Supabase |
| SUPABASE_KEY | да | — | Anon key Supabase |
| OPENROUTER_API_KEY | нет | — | Ключ OpenRouter для LLM |
| HOST | нет | 0.0.0.0 | Хост сервера |
| PORT | нет | 8000 | Порт сервера |
| DEBUG | нет | true | Режим отладки |
| HOURLY_RATE | нет | 5000 | Ставка за час (рублей) |

### .env.example

```bash
SUPABASE_URL=https://xxxxx.supabase.co/rest/v1
SUPABASE_KEY=eyJhbGciOiJIUzI1NiIs...
OPENROUTER_API_KEY=sk-or-v1-...
```

---

## Что можно улучшить

Это тестовое задание, не продакшен. Очевидные пробелы:

**Безопасность**
- Нет аутентификации — API полностью открыт
- Нет rate limiting — можно заспамить запросами

**Масштабируемость**
- Нет пагинации — limit=1000 это костыль
- Round-robin в файле — не работает на нескольких инстансах
- Нет кэширования — каждый запрос идёт в базу

**Надёжность**
- Нет ретраев — если Supabase лежит, запрос падает
- Нет circuit breaker — если LLM тормозит, всё тормозит
- Логирование минимальное

**Тесты**
- Покрыт happy path, edge cases не все
- Нет e2e тестов
- Нет тестов фронтенда

**UX**
- Ошибки показываются как есть, без человеческих сообщений
- Нет оффлайн-режима
- Нет оптимистичных обновлений

---

## Структура файлов

```
hrtest/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── categories.py
│   ├── models.py
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── requests.py
│   │   └── employees.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── supabase.py
│   │   ├── llm.py
│   │   └── assignment.py
│   └── tests/
│       ├── __init__.py
│       ├── test_api.py
│       ├── test_models.py
│       └── test_services.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── components/
        │   ├── index.ts
        │   ├── ui/
        │   ├── layout/
        │   └── features/
        ├── hooks/
        │   └── useAppData.ts
        ├── lib/
        │   ├── api.ts
        │   ├── constants.ts
        │   └── utils.ts
        └── types/
            └── index.ts
```
