"""
Конфигурация приложения.
Загружает переменные окружения из .env файла.
"""
import os
from dotenv import load_dotenv

# Загружаем .env из корня проекта
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))


class ConfigError(Exception):
    """Ошибка конфигурации."""
    pass


def _get_required_env(key: str) -> str:
    """Получить обязательную переменную окружения."""
    value = os.getenv(key)
    if not value:
        raise ConfigError(
            f"Переменная окружения {key} не задана. "
            f"Создайте файл .env в корне проекта и добавьте {key}=<значение>"
        )
    return value


class Config:
    """Настройки приложения."""
    
    # Supabase (обязательные)
    SUPABASE_URL: str
    SUPABASE_KEY: str
    
    # OpenRouter (опционально — есть fallback)
    OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
    OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
    LLM_MODEL = "deepseek/deepseek-chat"
    
    # Server
    HOST = os.getenv("HOST", "0.0.0.0")
    PORT = int(os.getenv("PORT", "8000"))
    DEBUG = os.getenv("DEBUG", "true").lower() == "true"
    
    # Business logic
    HOURLY_RATE = int(os.getenv("HOURLY_RATE", "5000"))  # Рублей за час
    MAX_QUERY_LIMIT = 1000  # Максимальный limit для запросов
    DEFAULT_QUERY_LIMIT = 50  # Дефолтный limit
    
    # CORS
    CORS_ORIGINS = [
        "http://localhost:5173",  # Vite dev server
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]
    
    def __init__(self):
        """Инициализация с валидацией обязательных переменных."""
        self.SUPABASE_URL = _get_required_env("SUPABASE_URL")
        self.SUPABASE_KEY = _get_required_env("SUPABASE_KEY")


config = Config()
