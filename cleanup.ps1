Write-Host "--- Очистка мусора Docker (безопасно для запущенного проекта) ---" -ForegroundColor Cyan

# 1. Удаляем остановленные контейнеры
Write-Host "`n[1/4] Удаление остановленных контейнеров..." -ForegroundColor Yellow
docker container prune -f

# 2. Удаляем "висячие" (неиспользуемые) образы
Write-Host "`n[2/4] Удаление неиспользуемых образов..." -ForegroundColor Yellow
docker image prune -f

# 3. Удаляем неиспользуемые сети
Write-Host "`n[3/4] Удаление неиспользуемых сетей..." -ForegroundColor Yellow
docker network prune -f

# 4. Очищаем кеш сборки (build cache)
Write-Host "`n[4/4] Очистка кеша сборки (build cache)..." -ForegroundColor Yellow
docker builder prune -f

Write-Host "`n--- Готово! Мусор удален. Ваши контейнеры и база данных в безопасности. ---" -ForegroundColor Green