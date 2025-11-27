"""
Тесты для API эндпоинтов.
"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock, AsyncMock

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app


@pytest.fixture
def client():
    """Создаёт тестовый клиент."""
    return TestClient(app)


class TestHealthEndpoints:
    """Тесты для health эндпоинтов."""
    
    def test_root_endpoint(self, client):
        """Тест корневого эндпоинта."""
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "HR Test API"
        assert "version" in data
        assert "docs" in data
    
    def test_health_endpoint(self, client):
        """Тест health check."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "llm_configured" in data
        assert "supabase_configured" in data


class TestEmployeesEndpoints:
    """Тесты для API работников."""
    
    @patch('routes.employees.supabase_service')
    def test_get_employees_success(self, mock_supabase, client):
        """Тест успешного получения списка работников."""
        mock_supabase.get_active_employees = AsyncMock(return_value=[
            {"id": "1", "full_name": "Иван Иванов", "role": "developer", "status": "active"},
            {"id": "2", "full_name": "Пётр Петров", "role": "manager", "status": "active"},
        ])
        
        response = client.get("/api/employees")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert data[0]["full_name"] == "Иван Иванов"
    
    @patch('routes.employees.supabase_service')
    def test_get_employees_empty(self, mock_supabase, client):
        """Тест получения пустого списка работников."""
        mock_supabase.get_active_employees = AsyncMock(return_value=[])
        
        response = client.get("/api/employees")
        assert response.status_code == 200
        assert response.json() == []


class TestRequestsEndpoints:
    """Тесты для API заявок."""
    
    @patch('routes.requests.supabase_service')
    @patch('routes.requests.llm_service')
    @patch('routes.requests.assignment_service')
    def test_create_request_success(
        self, 
        mock_assignment, 
        mock_llm, 
        mock_supabase, 
        client
    ):
        """Тест успешного создания заявки."""
        # Настройка моков (async)
        mock_supabase.get_active_employees = AsyncMock(return_value=[
            {"id": "emp-1", "full_name": "Тестовый работник", "role": "dev", "status": "active"}
        ])
        mock_supabase.create_request = AsyncMock(return_value={
            "id": "req-1",
            "description": "Тестовая заявка",
            "created_at": "2024-01-01T00:00:00Z"
        })
        mock_supabase.create_order = AsyncMock(return_value={
            "id": "ord-1",
            "request_id": "req-1",
            "employee_id": "emp-1",
            "order_summary": "Тест",
            "amount": 5000
        })
        
        mock_llm.analyze_message = AsyncMock(return_value=MagicMock(
            category="консультация",
            summary="Тестовое описание",
            priority="medium",
            estimated_hours=1
        ))
        
        mock_assignment.assign.return_value = {
            "id": "emp-1", 
            "full_name": "Тестовый работник",
            "role": "dev",
            "status": "active"
        }
        
        response = client.post(
            "/api/requests",
            json={"message": "Тестовая заявка на консультацию"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "request" in data
        assert "order" in data
        assert "employee" in data
        assert "analysis" in data
        assert data["message"] == "Заявка успешно обработана"
    
    @patch('routes.requests.llm_service')
    @patch('routes.requests.supabase_service')
    def test_create_request_no_employees(self, mock_supabase, mock_llm, client):
        """Тест создания заявки без доступных работников."""
        mock_llm.analyze_message = AsyncMock(return_value=MagicMock(
            category="консультация",
            summary="Тест",
            priority="medium",
            estimated_hours=1
        ))
        mock_supabase.get_active_employees = AsyncMock(return_value=[])
        
        response = client.post(
            "/api/requests",
            json={"message": "Тестовая заявка"}
        )
        
        assert response.status_code == 503
        assert "Нет доступных работников" in response.json()["detail"]
    
    def test_create_request_empty_message(self, client):
        """Тест создания заявки с пустым сообщением."""
        response = client.post(
            "/api/requests",
            json={"message": ""}
        )
        
        assert response.status_code == 422  # Validation error
    
    @patch('routes.requests.supabase_service')
    def test_get_requests_success(self, mock_supabase, client):
        """Тест получения списка заявок."""
        mock_supabase.get_requests = AsyncMock(return_value=[
            {"id": "req-1", "description": "Заявка 1", "created_at": None},
            {"id": "req-2", "description": "Заявка 2", "created_at": None},
        ])
        
        response = client.get("/api/requests")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
    
    @patch('routes.requests.supabase_service')
    def test_get_orders_success(self, mock_supabase, client):
        """Тест получения списка заказов."""
        mock_supabase.get_orders = AsyncMock(return_value=[
            {
                "id": "ord-1", 
                "request_id": "req-1", 
                "employee_id": "emp-1",
                "order_summary": "Заказ 1",
                "amount": 10000,
                "created_at": None
            }
        ])
        
        response = client.get("/api/orders")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["amount"] == 10000
    
    @patch('routes.requests.supabase_service')
    def test_get_stats_success(self, mock_supabase, client):
        """Тест получения статистики."""
        mock_supabase.get_stats = AsyncMock(return_value={
            "total_requests": 10,
            "total_orders": 8,
            "total_employees": 3,
            "total_amount": 150000,
            "by_category": {"аудит": 3, "консультация": 5}
        })
        
        response = client.get("/api/stats")
        assert response.status_code == 200
        data = response.json()
        assert data["total_requests"] == 10
        assert data["total_orders"] == 8
        assert data["total_amount"] == 150000
