import pytest
import httpx
import uuid

# Базовый URL вашего API (Nginx Gateway)
BASE_URL = "http://localhost:8080"

# Фикстура event_loop для pytest-asyncio (как требовалось в задании)
@pytest.fixture(scope="session")
def event_loop():
    import asyncio
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()

# Генератор уникальных имен для тестов (чтобы не было конфликтов в БД)
def get_unique_username():
    return f"testuser_{uuid.uuid4().hex[:8]}"

# 1. ТЕСТЫ АВТОРИЗАЦИИ (USERS)

@pytest.mark.asyncio
async def test_register_user(event_loop):
    """Тест: Регистрация нового пользователя"""
    username = get_unique_username()
    data = {"name": username, "password": "securepassword"}
    
    async with httpx.AsyncClient() as client:
        response = await client.post(f"{BASE_URL}/users/register", json=data)
    
    assert response.status_code == 200
    assert response.json()["name"] == username
    assert "id" in response.json()

@pytest.mark.asyncio
async def test_login_user(event_loop):
    """Тест: Вход пользователя и получение токена"""
    username = get_unique_username()
    
    async with httpx.AsyncClient() as client:
        # Сначала регистрируем
        await client.post(f"{BASE_URL}/users/register", json={"name": username, "password": "securepassword"})
        
        # Затем логинимся
        response = await client.post(f"{BASE_URL}/users/login", json={"name": username, "password": "securepassword"})
    
    assert response.status_code == 200
    assert "token" in response.json()
    assert response.json()["name"] == username

@pytest.mark.asyncio
async def test_login_invalid_password(event_loop):
    """Тест: Вход с неверным паролем (должен вернуть 401)"""
    async with httpx.AsyncClient() as client:
        response = await client.post(f"{BASE_URL}/users/login", json={"name": "nonexistent_user", "password": "wrong"})
    
    assert response.status_code == 401
    assert response.json()["detail"] == "invalid credentials"

# 2. ТЕСТЫ КАТАЛОГА (PRODUCTS)

@pytest.mark.asyncio
async def test_get_products(event_loop):
    """Тест: Получение списка товаров (категория по умолчанию)"""
    async with httpx.AsyncClient() as client:
        response = await client.get(f"{BASE_URL}/products?category=products")
    
    assert response.status_code == 200
    assert isinstance(response.json(), list)
    # Если товары есть, проверяем структуру
    if len(response.json()) > 0:
        assert "title" in response.json()[0]
        assert "price" in response.json()[0]

# 3. ТЕСТЫ КОРЗИНЫ И ЗАКАЗОВ

@pytest.mark.asyncio
async def test_add_to_cart_and_checkout(event_loop):
    """Тест: Добавление в корзину, оформление и проверка статуса"""
    username = get_unique_username()
    
    async with httpx.AsyncClient() as client:
        # 1. Регистрация
        await client.post(f"{BASE_URL}/users/register", json={"name": username, "password": "pass123"})
        
        # 2. Логин (получаем токен)
        login_res = await client.post(f"{BASE_URL}/users/login", json={"name": username, "password": "pass123"})
        token = login_res.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # 3. Получаем список товаров, чтобы взять ID первого попавшегося
        products_res = await client.get(f"{BASE_URL}/products")
        products = products_res.json()
        
        if not products:
            pytest.skip("Нет товаров в базе для теста корзины")
            
        product_id = products[0]["id"]
        
        # 4. Добавляем в корзину
        cart_add_res = await client.post(f"{BASE_URL}/cart/items", json={"product_id": product_id, "qty": 1}, headers=headers)
        assert cart_add_res.status_code == 200
        
        # 5. Смотрим корзину
        cart_res = await client.get(f"{BASE_URL}/cart", headers=headers)
        assert cart_res.status_code == 200
        assert len(cart_res.json()["items"]) > 0
        
        # 6. Оформляем заказ
        checkout_res = await client.post(f"{BASE_URL}/cart/checkout", headers=headers)
        assert checkout_res.status_code == 200
        assert checkout_res.json()["status"] == "in_transit"
        order_id = checkout_res.json()["order_id"]
        
        # 7. Проверяем, что заказ появился в истории
        my_orders_res = await client.get(f"{BASE_URL}/my/orders", headers=headers)
        assert my_orders_res.status_code == 200
        orders = my_orders_res.json()
        assert any(o["id"] == order_id for o in orders)

# 4. ТЕСТЫ БЕЗОПАСНОСТИ (АДМИНКА)

@pytest.mark.asyncio
async def test_admin_access_denied(event_loop):
    """Тест: Обычный пользователь не может получить доступ к админке"""
    username = get_unique_username()
    
    async with httpx.AsyncClient() as client:
        await client.post(f"{BASE_URL}/users/register", json={"name": username, "password": "pass123"})
        login_res = await client.post(f"{BASE_URL}/users/login", json={"name": username, "password": "pass123"})
        token = login_res.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Пытаемся получить список всех заказов (доступно только админу)
        response = await client.get(f"{BASE_URL}/orders/all", headers=headers)
        
    assert response.status_code == 403
    assert "администратора" in response.json()["detail"]