"""
HR Test API — FastAPI приложение для обработки заявок.
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from config import config
from models import HealthResponse
from routes.requests import router as requests_router
from routes.employees import router as employees_router
from services.llm import llm_service
from services.supabase import supabase_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Управление жизненным циклом приложения."""
    # Startup
    yield
    # Shutdown — закрываем HTTP клиенты
    await llm_service.close()
    await supabase_service.close()


# Создаём приложение
app = FastAPI(
    title="HR Test API",
    description="API для обработки заявок на консультации",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Подключаем роуты
app.include_router(requests_router)
app.include_router(employees_router)


@app.get("/", tags=["health"])
async def root():
    """Корневой эндпоинт."""
    return {
        "name": "HR Test API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health", response_model=HealthResponse, tags=["health"])
async def health_check():
    """Проверка здоровья сервиса."""
    return HealthResponse(
        status="ok",
        llm_configured=llm_service.is_configured,
        supabase_configured=bool(config.SUPABASE_KEY)
    )


if __name__ == "__main__":
    print("=" * 60)
    print("🚀 Запуск HR Test API")
    print("=" * 60)
    print(f"📍 Host: {config.HOST}:{config.PORT}")
    print(f"📚 Docs: http://localhost:{config.PORT}/docs")
    print(f"🤖 LLM: {'✓ настроен' if llm_service.is_configured else '✗ не настроен'}")
    print("=" * 60)
    
    uvicorn.run(
        "main:app",
        host=config.HOST,
        port=config.PORT,
        reload=config.DEBUG
    )
