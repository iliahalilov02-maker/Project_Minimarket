# Minimarket — микросервисный минимаркет

## Описание
Учебный проект: онлайн-минимаркет из 3 микросервисов + API Gateway + PostgreSQL.
Клиент → Gateway (Nginx :8080) → Users / Products / Orders → PostgreSQL.

## Сервисы
| Сервис | Порт (внутр.) | Назначение |
|---|---|---|
| gateway | 8080 (наружу) | единая точка входа |
| users | 8000 | пользователи |
| products | 8000 | товары, резерв остатка |
| orders | 8000 | заказы + имитация уведомлений (лог) |
| db | 5432 | PostgreSQL 16, БД `app`, volume `db_data` |

## Стек
Python 3.12, FastAPI, SQLAlchemy, psycopg2, httpx, PostgreSQL 16, Nginx, Docker Compose.

## Запуск
```bash
docker compose up --build -d
docker compose ps

### Обслуживание проекта
Для очистки диска от старых образов Docker и кеша сборки запустите:
.\cleanup.ps1
Данный скрипт безопасен и не затрагивает запущенные контейнеры и базу данных.