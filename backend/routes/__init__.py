"""
API маршруты.
"""
from .requests import router as requests_router
from .employees import router as employees_router

__all__ = ["requests_router", "employees_router"]
