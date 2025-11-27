"""
Тесты для моделей.
"""
import pytest
from pydantic import ValidationError

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models import (
    RequestCreate,
    LLMAnalysis,
    Priority,
    Employee,
    RequestResponse,
    OrderResponse,
    StatsResponse
)


class TestRequestCreate:
    """Тесты для модели создания заявки."""
    
    def test_valid_message(self):
        """Тест валидного сообщения."""
        request = RequestCreate(message="Тестовая заявка")
        assert request.message == "Тестовая заявка"
    
    def test_empty_message_fails(self):
        """Тест пустого сообщения."""
        with pytest.raises(ValidationError):
            RequestCreate(message="")
    
    def test_max_length(self):
        """Тест максимальной длины."""
        long_message = "a" * 2000
        request = RequestCreate(message=long_message)
        assert len(request.message) == 2000
    
    def test_too_long_message_fails(self):
        """Тест слишком длинного сообщения."""
        with pytest.raises(ValidationError):
            RequestCreate(message="a" * 2001)


class TestLLMAnalysis:
    """Тесты для модели анализа LLM."""
    
    def test_default_values(self):
        """Тест значений по умолчанию."""
        analysis = LLMAnalysis(
            category="консультация",
            summary="Тест"
        )
        assert analysis.priority == Priority.MEDIUM
        assert analysis.estimated_hours == 1
    
    def test_custom_values(self):
        """Тест кастомных значений."""
        analysis = LLMAnalysis(
            category="аудит",
            summary="Полный аудит",
            priority=Priority.HIGH,
            estimated_hours=40
        )
        assert analysis.category == "аудит"
        assert analysis.priority == Priority.HIGH
        assert analysis.estimated_hours == 40


class TestPriority:
    """Тесты для enum приоритета."""
    
    def test_priority_values(self):
        """Тест значений приоритета."""
        assert Priority.LOW.value == "low"
        assert Priority.MEDIUM.value == "medium"
        assert Priority.HIGH.value == "high"
    
    def test_priority_from_string(self):
        """Тест создания из строки."""
        assert Priority("low") == Priority.LOW
        assert Priority("high") == Priority.HIGH


class TestEmployee:
    """Тесты для модели работника."""
    
    def test_required_fields(self):
        """Тест обязательных полей."""
        emp = Employee(id="1", full_name="Иван Иванов")
        assert emp.id == "1"
        assert emp.full_name == "Иван Иванов"
        assert emp.status == "active"  # Default
    
    def test_optional_fields(self):
        """Тест опциональных полей."""
        emp = Employee(
            id="1",
            full_name="Иван Иванов",
            role="developer",
            status="inactive"
        )
        assert emp.role == "developer"
        assert emp.status == "inactive"


class TestStatsResponse:
    """Тесты для модели статистики."""
    
    def test_all_fields(self):
        """Тест всех полей."""
        stats = StatsResponse(
            total_requests=100,
            total_orders=80,
            total_employees=5,
            total_amount=500000.0,
            by_category={"аудит": 30, "консультация": 50}
        )
        
        assert stats.total_requests == 100
        assert stats.total_orders == 80
        assert stats.total_employees == 5
        assert stats.total_amount == 500000.0
        assert stats.by_category["аудит"] == 30
