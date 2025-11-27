"""
Сервисы бизнес-логики.
"""
from .supabase import SupabaseService
from .llm import LLMService
from .assignment import AssignmentService

__all__ = ["SupabaseService", "LLMService", "AssignmentService"]
