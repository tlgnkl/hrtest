"""
Единый источник категорий услуг.
Используется для категоризации заявок в LLM, статистике и фронтенде.
"""
from typing import List, Tuple


# Категории с ключевыми словами для детекции
CATEGORIES: dict[str, dict] = {
    "аудит": {
        "keywords": ["аудит", "проверка", "ревизия"],
        "default_hours": 40,
        "priority": "high",
    },
    "налоги": {
        "keywords": ["налог", "ндс", "ндфл", "декларация", "отчёт", "отчет"],
        "default_hours": 8,
        "priority": "medium",
    },
    "регистрация": {
        "keywords": ["регистрац", "открыть", "ооо", "ип", "оквэд", "создание компании"],
        "default_hours": 4,
        "priority": "medium",
    },
    "восстановление учёта": {
        "keywords": ["восстановлен", "утрачен", "потерян"],
        "default_hours": 60,
        "priority": "high",
    },
    "консультация": {
        "keywords": ["консультац", "подскаж", "вопрос", "помоги"],
        "default_hours": 1,
        "priority": "medium",
    },
}

# Дефолтная категория
DEFAULT_CATEGORY = "консультация"

# Список всех категорий для валидации
ALL_CATEGORIES: List[str] = list(CATEGORIES.keys())


def detect_category(text: str) -> str:
    """
    Определить категорию по тексту.
    
    Args:
        text: Текст для анализа
        
    Returns:
        Название категории
    """
    lower = text.lower()
    
    for category, data in CATEGORIES.items():
        for keyword in data["keywords"]:
            if keyword in lower:
                return category
    
    return DEFAULT_CATEGORY


def get_category_keywords(category: str) -> List[str]:
    """Получить ключевые слова категории."""
    return CATEGORIES.get(category, {}).get("keywords", [])


def get_category_default_hours(category: str) -> int:
    """Получить дефолтные часы для категории."""
    return CATEGORIES.get(category, {}).get("default_hours", 1)


def get_all_keywords() -> List[Tuple[str, str]]:
    """Получить все пары (категория, ключевое слово)."""
    result = []
    for category, data in CATEGORIES.items():
        for keyword in data["keywords"]:
            result.append((category, keyword))
    return result
