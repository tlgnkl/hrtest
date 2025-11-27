"""
API для работы с заявками.
"""
from fastapi import APIRouter, HTTPException, Query
from typing import List

from config import config
from categories import CATEGORIES, ALL_CATEGORIES
from models import (
    RequestCreate,
    RequestResponse,
    ProcessRequestResponse,
    OrderResponse,
    Employee,
    LLMAnalysis,
    StatsResponse
)
from services.supabase import supabase_service
from services.llm import llm_service
from services.assignment import assignment_service

router = APIRouter(prefix="/api", tags=["requests"])


@router.post("/requests", response_model=ProcessRequestResponse)
async def create_request(data: RequestCreate):
    """
    Обработать входящую заявку.
    
    Флоу:
    1. Анализ сообщения с помощью LLM
    2. Получение списка активных работников
    3. Назначение работника (random)
    4. Создание заявки в БД
    5. Создание заказа к заявке
    """
    try:
        # 1. Анализируем сообщение
        analysis = await llm_service.analyze_message(data.message)
        
        # 2. Получаем работников
        employees = await supabase_service.get_active_employees()
        if not employees:
            raise HTTPException(
                status_code=503,
                detail="Нет доступных работников"
            )
        
        # 3. Назначаем работника
        employee = assignment_service.assign(employees, strategy="random")
        if not employee:
            raise HTTPException(
                status_code=503,
                detail="Не удалось назначить работника"
            )
        
        # 4. Создаём заявку
        request_data = await supabase_service.create_request(data.message)
        
        # 5. Создаём заказ
        amount = analysis.estimated_hours * config.HOURLY_RATE
        order_data = await supabase_service.create_order(
            request_id=request_data["id"],
            employee_id=employee["id"],
            order_summary=analysis.summary,
            amount=amount
        )
        
        return ProcessRequestResponse(
            request=RequestResponse(
                id=request_data["id"],
                description=request_data["description"],
                created_at=request_data.get("created_at")
            ),
            order=OrderResponse(
                id=order_data["id"],
                request_id=order_data["request_id"],
                employee_id=order_data["employee_id"],
                order_summary=order_data.get("order_summary"),
                amount=order_data.get("amount"),
                created_at=order_data.get("created_at")
            ),
            employee=Employee(
                id=employee["id"],
                full_name=employee.get("full_name", "Unknown"),
                role=employee.get("role"),
                status=employee.get("status", "active")
            ),
            analysis=LLMAnalysis(
                category=analysis.category,
                summary=analysis.summary,
                priority=analysis.priority,
                estimated_hours=analysis.estimated_hours
            ),
            message="Заявка успешно обработана"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка обработки заявки: {str(e)}"
        )


@router.get("/requests", response_model=List[RequestResponse])
async def get_requests(
    limit: int = Query(
        default=config.DEFAULT_QUERY_LIMIT,
        ge=1,
        le=config.MAX_QUERY_LIMIT,
        description="Максимальное количество записей"
    )
):
    """Получить список заявок."""
    try:
        requests_list = await supabase_service.get_requests(limit=limit)
        return [
            RequestResponse(
                id=r["id"],
                description=r["description"],
                created_at=r.get("created_at")
            )
            for r in requests_list
        ]
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения заявок: {str(e)}"
        )


@router.get("/orders", response_model=List[OrderResponse])
async def get_orders(
    limit: int = Query(
        default=config.DEFAULT_QUERY_LIMIT,
        ge=1,
        le=config.MAX_QUERY_LIMIT,
        description="Максимальное количество записей"
    )
):
    """Получить список заказов."""
    try:
        orders_list = await supabase_service.get_orders(limit=limit)
        return [
            OrderResponse(
                id=o["id"],
                request_id=o["request_id"],
                employee_id=o["employee_id"],
                order_summary=o.get("order_summary"),
                amount=o.get("amount"),
                created_at=o.get("created_at")
            )
            for o in orders_list
        ]
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения заказов: {str(e)}"
        )


@router.get("/stats", response_model=StatsResponse)
async def get_stats():
    """Получить статистику."""
    try:
        stats = await supabase_service.get_stats()
        return StatsResponse(**stats)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения статистики: {str(e)}"
        )


@router.get("/categories")
async def get_categories():
    """
    Получить список категорий услуг.
    Используется фронтендом для синхронизации.
    """
    return {
        "categories": [
            {
                "id": cat_name,
                "name": cat_name.title(),
                "keywords": cat_data["keywords"],
                "default_hours": cat_data["default_hours"],
                "priority": cat_data["priority"],
            }
            for cat_name, cat_data in CATEGORIES.items()
        ]
    }
