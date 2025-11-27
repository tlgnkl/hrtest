"""
Pydantic модели для API.
"""
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum


class Priority(str, Enum):
    """Приоритет заявки."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Employee(BaseModel):
    """Модель работника."""
    id: str
    full_name: str
    role: Optional[str] = None
    status: str = "active"
    created_at: Optional[datetime] = None


class RequestCreate(BaseModel):
    """Создание новой заявки (входящее сообщение)."""
    message: str = Field(..., min_length=1, max_length=2000, description="Текст сообщения заявки")


class RequestResponse(BaseModel):
    """Ответ с данными заявки."""
    id: str
    description: str
    created_at: Optional[datetime] = None


class LLMAnalysis(BaseModel):
    """Результат анализа сообщения LLM."""
    category: str
    summary: str
    priority: Priority = Priority.MEDIUM
    estimated_hours: int = 1


class OrderResponse(BaseModel):
    """Ответ с данными заказа."""
    id: str
    request_id: str
    employee_id: str
    order_summary: Optional[str] = None
    amount: Optional[float] = None
    created_at: Optional[datetime] = None


class ProcessRequestResponse(BaseModel):
    """Полный ответ обработки заявки."""
    request: RequestResponse
    order: OrderResponse
    employee: Employee
    analysis: LLMAnalysis
    message: str = "Заявка успешно обработана"


class HealthResponse(BaseModel):
    """Ответ проверки здоровья."""
    status: str = "ok"
    llm_configured: bool
    supabase_configured: bool


class StatsResponse(BaseModel):
    """Статистика."""
    total_requests: int
    total_orders: int
    total_employees: int
    total_amount: float
    by_category: dict
