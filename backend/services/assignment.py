"""
Сервис для назначения работников на заявки.
Поддерживает персистентный round-robin через локальный файл.
"""
import json
import random
import logging
from pathlib import Path
from typing import List, Optional
from filelock import FileLock

logger = logging.getLogger(__name__)

# Путь к файлу состояния (рядом с backend)
STATE_FILE = Path(__file__).parent.parent / ".assignment_state.json"
LOCK_FILE = STATE_FILE.with_suffix(".lock")


class AssignmentService:
    """Сервис распределения заявок между работниками."""
    
    def __init__(self):
        self._state_file = STATE_FILE
        self._lock_file = LOCK_FILE
    
    def _read_state(self) -> dict:
        """Прочитать состояние из файла."""
        try:
            if self._state_file.exists():
                return json.loads(self._state_file.read_text())
        except Exception as e:
            logger.warning(f"Failed to read state file: {e}")
        return {"last_employee_id": None}
    
    def _write_state(self, state: dict) -> None:
        """Записать состояние в файл."""
        try:
            self._state_file.write_text(json.dumps(state, indent=2))
        except Exception as e:
            logger.warning(f"Failed to write state file: {e}")
    
    def assign_random(self, employees: List[dict]) -> Optional[dict]:
        """Назначить случайного работника."""
        if not employees:
            return None
        return random.choice(employees)
    
    def assign_round_robin(self, employees: List[dict]) -> Optional[dict]:
        """
        Назначить работника по round-robin.
        Персистентно сохраняет состояние между перезапусками.
        """
        if not employees:
            return None
        
        try:
            # Используем файловую блокировку для thread-safety
            lock = FileLock(str(self._lock_file), timeout=5)
            with lock:
                state = self._read_state()
                last_id = state.get("last_employee_id")
                
                # Находим индекс последнего назначенного
                employee_ids = [e["id"] for e in employees]
                
                if last_id and last_id in employee_ids:
                    last_index = employee_ids.index(last_id)
                    next_index = (last_index + 1) % len(employees)
                else:
                    next_index = 0
                
                selected = employees[next_index]
                
                # Сохраняем состояние
                self._write_state({"last_employee_id": selected["id"]})
                
                return selected
                
        except Exception as e:
            logger.error(f"Round-robin failed, falling back to random: {e}")
            return self.assign_random(employees)
    
    def assign(self, employees: List[dict], strategy: str = "random") -> Optional[dict]:
        """
        Назначить работника согласно стратегии.
        
        Args:
            employees: Список работников
            strategy: "random" или "round_robin"
        """
        if strategy == "round_robin":
            return self.assign_round_robin(employees)
        return self.assign_random(employees)


# Singleton instance
assignment_service = AssignmentService()
