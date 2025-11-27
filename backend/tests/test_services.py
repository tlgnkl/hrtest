"""
Тесты для сервисов.
"""
import pytest
from unittest.mock import patch, MagicMock, AsyncMock
import json
import tempfile
from pathlib import Path

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.llm import LLMService
from services.assignment import AssignmentService
from models import Priority


class TestLLMService:
    """Тесты для LLM сервиса."""
    
    def test_is_configured_with_key(self):
        """Тест проверки конфигурации с ключом."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = "test-key"
            mock_config.OPENROUTER_URL = "https://test.url"
            mock_config.LLM_MODEL = "test-model"
            
            service = LLMService()
            assert service.is_configured is True
    
    def test_is_configured_without_key(self):
        """Тест проверки конфигурации без ключа."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = "https://test.url"
            mock_config.LLM_MODEL = "test-model"
            
            service = LLMService()
            assert service.is_configured is False
    
    def test_fallback_analysis_audit(self):
        """Тест фоллбэк анализа для аудита."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = ""
            mock_config.LLM_MODEL = ""
            
            service = LLMService()
            result = service._fallback_analysis("Нужен полный аудит бухгалтерии")
            
            assert result.category == "аудит"
            assert result.priority == Priority.HIGH
            assert result.estimated_hours == 40
    
    def test_fallback_analysis_urgent(self):
        """Тест фоллбэк анализа для срочных заявок."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = ""
            mock_config.LLM_MODEL = ""
            
            service = LLMService()
            result = service._fallback_analysis("Срочно нужна консультация")
            
            assert result.priority == Priority.HIGH
    
    def test_fallback_analysis_registration(self):
        """Тест фоллбэк анализа для регистрации."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = ""
            mock_config.LLM_MODEL = ""
            
            service = LLMService()
            result = service._fallback_analysis("Хотим открыть ООО, нужна регистрация")
            
            assert result.category == "регистрация"
            assert result.priority == Priority.MEDIUM
    
    def test_fallback_analysis_restoration(self):
        """Тест фоллбэк анализа для восстановления учёта."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = ""
            mock_config.LLM_MODEL = ""
            
            service = LLMService()
            result = service._fallback_analysis("Требуется восстановление бухучёта")
            
            assert result.category == "восстановление учёта"
            assert result.priority == Priority.HIGH
            assert result.estimated_hours == 60
    
    def test_fallback_analysis_taxes(self):
        """Тест фоллбэк анализа для налогов."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = ""
            mock_config.OPENROUTER_URL = ""
            mock_config.LLM_MODEL = ""
            
            service = LLMService()
            result = service._fallback_analysis("Вопрос по НДС и налогам")
            
            assert result.category == "налоги"
    
    @pytest.mark.asyncio
    async def test_analyze_message_success(self):
        """Тест успешного анализа сообщения через LLM."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = "test-key"
            mock_config.OPENROUTER_URL = "https://test.url"
            mock_config.LLM_MODEL = "test-model"
            
            service = LLMService()
            
            # Мок успешного ответа от API
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_response.json.return_value = {
                "choices": [{
                    "message": {
                        "content": '{"category": "аудит", "summary": "Аудит за 2024", "priority": "high", "estimated_hours": 40}'
                    }
                }]
            }
            
            # Мокаем httpx клиент
            with patch.object(service, 'client') as mock_client:
                mock_client.post = AsyncMock(return_value=mock_response)
                
                result = await service.analyze_message("Нужен аудит")
                
                assert result.category == "аудит"
                assert result.priority == Priority.HIGH
                assert result.estimated_hours == 40
    
    @pytest.mark.asyncio
    async def test_analyze_message_fallback_on_error(self):
        """Тест fallback при ошибке LLM."""
        with patch('services.llm.config') as mock_config:
            mock_config.OPENROUTER_API_KEY = "test-key"
            mock_config.OPENROUTER_URL = "https://test.url"
            mock_config.LLM_MODEL = "test-model"
            
            service = LLMService()
            
            # Мокаем httpx клиент с ошибкой
            with patch.object(service, 'client') as mock_client:
                mock_client.post = AsyncMock(side_effect=Exception("Network error"))
                
                result = await service.analyze_message("Нужен аудит")
                
                # Должен вернуть fallback результат
                assert result.category == "аудит"


class TestAssignmentService:
    """Тесты для сервиса назначения."""
    
    def test_assign_random_with_employees(self):
        """Тест случайного назначения работника."""
        service = AssignmentService()
        employees = [
            {"id": "1", "name": "Иван"},
            {"id": "2", "name": "Пётр"},
        ]
        
        result = service.assign_random(employees)
        assert result is not None
        assert result["id"] in ["1", "2"]
    
    def test_assign_random_empty_list(self):
        """Тест назначения с пустым списком."""
        service = AssignmentService()
        result = service.assign_random([])
        assert result is None
    
    def test_assign_round_robin_with_temp_file(self):
        """Тест round-robin назначения с изолированным файлом."""
        # Создаём временный файл для теста
        with tempfile.TemporaryDirectory() as tmpdir:
            state_file = Path(tmpdir) / "test_state.json"
            lock_file = Path(tmpdir) / "test_state.lock"
            
            service = AssignmentService()
            service._state_file = state_file
            service._lock_file = lock_file
            
            employees = [
                {"id": "1", "name": "Иван"},
                {"id": "2", "name": "Пётр"},
                {"id": "3", "name": "Сидор"},
            ]
            
            # Первый вызов
            result1 = service.assign_round_robin(employees)
            assert result1["id"] == "1"
            
            # Второй вызов
            result2 = service.assign_round_robin(employees)
            assert result2["id"] == "2"
            
            # Третий вызов
            result3 = service.assign_round_robin(employees)
            assert result3["id"] == "3"
            
            # Четвёртый вызов (возврат к началу)
            result4 = service.assign_round_robin(employees)
            assert result4["id"] == "1"
    
    def test_assign_round_robin_persistence(self):
        """Тест персистентности round-robin между вызовами."""
        with tempfile.TemporaryDirectory() as tmpdir:
            state_file = Path(tmpdir) / "test_state.json"
            lock_file = Path(tmpdir) / "test_state.lock"
            
            employees = [
                {"id": "1", "name": "Иван"},
                {"id": "2", "name": "Пётр"},
            ]
            
            # Первый сервис
            service1 = AssignmentService()
            service1._state_file = state_file
            service1._lock_file = lock_file
            
            result1 = service1.assign_round_robin(employees)
            assert result1["id"] == "1"
            
            # Новый сервис (имитация рестарта)
            service2 = AssignmentService()
            service2._state_file = state_file
            service2._lock_file = lock_file
            
            result2 = service2.assign_round_robin(employees)
            assert result2["id"] == "2"  # Продолжает с того места
    
    def test_assign_with_strategy(self):
        """Тест назначения с выбором стратегии."""
        with tempfile.TemporaryDirectory() as tmpdir:
            state_file = Path(tmpdir) / "test_state.json"
            lock_file = Path(tmpdir) / "test_state.lock"
            
            service = AssignmentService()
            service._state_file = state_file
            service._lock_file = lock_file
            
            employees = [{"id": "1", "name": "Иван"}]
            
            # Random стратегия
            result = service.assign(employees, strategy="random")
            assert result is not None
            
            # Round-robin стратегия
            result = service.assign(employees, strategy="round_robin")
            assert result is not None
