"""
API для работы с работниками.
"""
from fastapi import APIRouter, HTTPException
from typing import List

from models import Employee
from services.supabase import supabase_service

router = APIRouter(prefix="/api", tags=["employees"])


@router.get("/employees", response_model=List[Employee])
async def get_employees(active_only: bool = True):
    """Получить список работников."""
    try:
        if active_only:
            employees = await supabase_service.get_active_employees()
        else:
            employees = await supabase_service.get_all_employees()
        
        return [
            Employee(
                id=e["id"],
                full_name=e.get("full_name", "Unknown"),
                role=e.get("role"),
                status=e.get("status", "active"),
                created_at=e.get("created_at")
            )
            for e in employees
        ]
    except Exception as e:
        import traceback
        print(f"ERROR: {traceback.format_exc()}")
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка получения работников: {str(e)}"
        )
