"""
Сервис для работы с Supabase.
Использует httpx для асинхронных запросов.
"""
import httpx
from typing import List, Optional
from config import config
from categories import detect_category


class SupabaseService:
    """Сервис для работы с Supabase REST API."""
    
    def __init__(self):
        self.base_url = config.SUPABASE_URL
        self.headers = {
            "apikey": config.SUPABASE_KEY,
            "Content-Type": "application/json",
            "Prefer": "return=representation"
        }
        self._client: Optional[httpx.AsyncClient] = None
    
    @property
    def client(self) -> httpx.AsyncClient:
        """Ленивая инициализация async клиента."""
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                headers=self.headers,
                timeout=10.0
            )
        return self._client
    
    async def close(self):
        """Закрыть клиент при завершении."""
        if self._client and not self._client.is_closed:
            await self._client.aclose()
    
    async def get_active_employees(self) -> List[dict]:
        """Получить список активных работников."""
        url = f"{self.base_url}/employees"
        params = {"status": "eq.active"}
        
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        return response.json()
    
    async def get_all_employees(self) -> List[dict]:
        """Получить список всех работников."""
        url = f"{self.base_url}/employees"
        
        response = await self.client.get(url)
        response.raise_for_status()
        
        return response.json()
    
    async def create_request(self, description: str) -> dict:
        """Создать новую заявку."""
        url = f"{self.base_url}/requests"
        data = {"description": description}
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        
        result = response.json()
        return result[0] if isinstance(result, list) else result
    
    async def create_order(
        self,
        request_id: str,
        employee_id: str,
        order_summary: Optional[str] = None,
        amount: Optional[float] = None
    ) -> dict:
        """Создать заказ к заявке."""
        url = f"{self.base_url}/orders"
        data = {
            "request_id": request_id,
            "employee_id": employee_id,
        }
        if order_summary:
            data["order_summary"] = order_summary
        if amount:
            data["amount"] = amount
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        
        result = response.json()
        return result[0] if isinstance(result, list) else result
    
    async def get_requests(self, limit: int = 50) -> List[dict]:
        """Получить список заявок."""
        url = f"{self.base_url}/requests"
        params = {"order": "created_at.desc", "limit": limit}
        
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        return response.json()
    
    async def get_orders(self, limit: int = 50) -> List[dict]:
        """Получить список заказов."""
        url = f"{self.base_url}/orders"
        params = {"order": "created_at.desc", "limit": limit}
        
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        return response.json()
    
    async def get_stats(self) -> dict:
        """Получить статистику."""
        # Параллельные запросы для лучшей производительности
        import asyncio
        requests_list, orders_list, employees_list = await asyncio.gather(
            self.get_requests(limit=config.MAX_QUERY_LIMIT),
            self.get_orders(limit=config.MAX_QUERY_LIMIT),
            self.get_all_employees()
        )
        
        total_amount = sum(o.get("amount", 0) or 0 for o in orders_list)
        
        # Подсчёт по категориям (из order_summary)
        by_category: dict[str, int] = {}
        for order in orders_list:
            summary = order.get("order_summary", "") or ""
            cat = detect_category(summary)
            by_category[cat] = by_category.get(cat, 0) + 1
        
        return {
            "total_requests": len(requests_list),
            "total_orders": len(orders_list),
            "total_employees": len(employees_list),
            "total_amount": total_amount,
            "by_category": by_category
        }


# Singleton instance
supabase_service = SupabaseService()
