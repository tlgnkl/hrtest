"""
Сервис для работы с LLM (DeepSeek через OpenRouter).
Использует httpx для асинхронных запросов.
"""
import json
import httpx
import logging
from typing import Optional
from config import config
from models import LLMAnalysis, Priority
from categories import detect_category, CATEGORIES, ALL_CATEGORIES

logger = logging.getLogger(__name__)


class LLMService:
    """Сервис анализа сообщений с помощью LLM."""
    
    def __init__(self):
        self.api_key = config.OPENROUTER_API_KEY
        self.url = config.OPENROUTER_URL
        self.model = config.LLM_MODEL
        self._client: Optional[httpx.AsyncClient] = None
    
    @property
    def is_configured(self) -> bool:
        """Проверка, настроен ли API ключ."""
        return bool(self.api_key)
    
    @property
    def client(self) -> httpx.AsyncClient:
        """Ленивая инициализация async клиента."""
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=30.0)
        return self._client
    
    async def close(self):
        """Закрыть клиент при завершении."""
        if self._client and not self._client.is_closed:
            await self._client.aclose()
    
    async def analyze_message(self, message: str) -> LLMAnalysis:
        """
        Анализирует сообщение с помощью DeepSeek.
        Возвращает категорию, краткое описание и приоритет.
        """
        if not self.is_configured:
            logger.info("LLM not configured, using fallback analysis")
            return self._fallback_analysis(message)
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        prompt = f"""Проанализируй заявку клиента на бухгалтерские/консалтинговые услуги.

Заявка: "{message}"

Верни JSON (только JSON, без markdown) со следующими полями:
- category: категория услуги (аудит, налоги, регистрация, восстановление учёта, консультация)
- summary: краткое описание заказа для внутреннего учёта (до 100 символов)
- priority: приоритет (high/medium/low) на основе срочности
- estimated_hours: примерная оценка трудозатрат в часах (число)

Пример ответа:
{{"category": "аудит", "summary": "Аудит бухгалтерии ООО за 2024", "priority": "high", "estimated_hours": 40}}"""
        
        payload = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3
        }
        
        try:
            response = await self.client.post(
                self.url,
                headers=headers,
                json=payload
            )
            response.raise_for_status()
            
            # Парсим JSON из ответа
            resp_data = response.json()
            content = resp_data["choices"][0]["message"]["content"]
            
            # Извлекаем JSON из ответа LLM
            json_match = content.find('{')
            if json_match != -1:
                json_end = content.rfind('}')
                if json_end != -1:
                    json_str_content = content[json_match:json_end + 1]
                    result = json.loads(json_str_content)
                    
                    return LLMAnalysis(
                        category=result.get("category", "консультация"),
                        summary=result.get("summary", message[:100]),
                        priority=Priority(result.get("priority", "medium")),
                        estimated_hours=int(result.get("estimated_hours", 1))
                    )
            
            raise ValueError("No JSON in LLM response")
            
        except httpx.HTTPStatusError as e:
            logger.error(f"LLM HTTP Error: {e.response.status_code} - {e.response.text}")
            return self._fallback_analysis(message)
        except Exception as e:
            logger.error(f"LLM Error: {type(e).__name__}: {e}")
            return self._fallback_analysis(message)
    
    def _fallback_analysis(self, message: str) -> LLMAnalysis:
        """Фоллбэк анализ если LLM недоступен."""
        message_lower = message.lower()
        
        # Определяем категорию через единый источник
        category = detect_category(message)
        cat_data = CATEGORIES.get(category, CATEGORIES["консультация"])
        
        # Определяем приоритет
        priority_str = cat_data.get("priority", "medium")
        # Срочность повышает приоритет
        if "срочн" in message_lower:
            priority_str = "high"
        
        return LLMAnalysis(
            category=category,
            summary=message[:100],
            priority=Priority(priority_str),
            estimated_hours=cat_data.get("default_hours", 1)
        )


# Singleton instance
llm_service = LLMService()
