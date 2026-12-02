import os, logging
from fastapi import FastAPI, HTTPException, Header, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy import create_engine, text
import httpx
from typing import List

logging.basicConfig(level=logging.INFO, format="%(asctime)s [orders] %(message)s")
log = logging.getLogger("orders")

USERS_URL = os.getenv("USERS_URL", "http://users:8000")
PRODUCTS_URL = os.getenv("PRODUCTS_URL", "http://products:8000")
engine = create_engine(os.getenv("DATABASE_URL"), pool_pre_ping=True)
app = FastAPI(title="Orders Service")

# --- МЕНЕДЖЕР ВЕБ-СОКЕТОВ ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        log.info("WebSocket connected. Total clients: %s", len(self.active_connections))

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        log.info("WebSocket disconnected. Total clients: %s", len(self.active_connections))

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except:
                pass

manager = ConnectionManager()

@app.websocket("/orders/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Ждем сообщений от клиента (чтобы соединение не закрывалось)
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# --- МОДЕЛИ ДАННЫХ ---
class OrderIn(BaseModel):
    user_id: int
    product_id: int
    qty: int = 1

class CartItemIn(BaseModel):
    product_id: int
    qty: int = 1

class StatusIn(BaseModel):
    status: str  # cart | in_transit | delivered

def uid_from_token(authorization: str | None) -> int:
    token = (authorization or "").replace("Bearer ", "")
    if not token:
        raise HTTPException(401, "login required")
    with engine.begin() as c:
        row = c.execute(text("SELECT id FROM users WHERE token=:t"), {"t": token}).fetchone()
    if not row:
        raise HTTPException(401, "invalid token")
    return row.id

@app.on_event("startup")
def init_db():
    with engine.begin() as c:
        c.execute(text("""
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                user_id INT NOT NULL,
                product_id INT NOT NULL,
                qty INT NOT NULL,
                total NUMERIC(10,2) NOT NULL
            );
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'in_transit';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_cart BOOLEAN DEFAULT FALSE;
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
            CREATE TABLE IF NOT EXISTS order_items (
                id SERIAL PRIMARY KEY,
                order_id INT NOT NULL,
                product_id INT NOT NULL,
                qty INT NOT NULL,
                price NUMERIC(10,2) NOT NULL
            );
        """))
    log.info("orders ready")

@app.get("/health")
def health():
    return {"status": "ok", "service": "orders"}

# ---- СТАРЫЙ СЦЕНАРИЙ ----
@app.post("/orders")
def create_order(o: OrderIn):
    r = httpx.get(f"{USERS_URL}/users/{o.user_id}", timeout=5)
    if r.status_code != 200:
        raise HTTPException(400, "user not found")
    r = httpx.get(f"{PRODUCTS_URL}/products/{o.product_id}", timeout=5)
    if r.status_code != 200:
        raise HTTPException(400, "product not found")
    product = r.json()
    r = httpx.post(f"{PRODUCTS_URL}/products/{o.product_id}/reserve",
                   params={"qty": o.qty}, timeout=5)
    if r.status_code != 200:
        raise HTTPException(409, "cannot reserve product")
    total = float(product["price"]) * o.qty
    with engine.begin() as c:
        row = c.execute(text("""
            INSERT INTO orders(user_id, product_id, qty, total, status, is_cart)
            VALUES (:u,:p,:q,:t,'in_transit',FALSE)
            RETURNING id,user_id,product_id,qty,total,status
        """), {"u": o.user_id, "p": o.product_id, "q": o.qty, "t": total}).fetchone()
    log.info("NOTIFICATION: order=%s user=%s product=%s qty=%s total=%s",
             row.id, row.user_id, row.product_id, row.qty, row.total)
    return dict(row._mapping)

# ---- КОРЗИНА ----
def _get_or_create_cart(user_id: int) -> int:
    with engine.begin() as c:
        row = c.execute(text(
            "SELECT id FROM orders WHERE user_id=:u AND is_cart=TRUE ORDER BY id DESC LIMIT 1"
        ), {"u": user_id}).fetchone()
        if row:
            return row.id
        row = c.execute(text("""
            INSERT INTO orders(user_id, product_id, qty, total, status, is_cart)
            VALUES (:u, 0, 0, 0, 'cart', TRUE) RETURNING id
        """), {"u": user_id}).fetchone()
        return row.id

@app.get("/cart")
def get_cart(authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    cart_id = _get_or_create_cart(uid)
    with engine.begin() as c:
        items = c.execute(text("""
            SELECT oi.id, oi.product_id, oi.qty, oi.price,
                   p.title, p.image_url
            FROM order_items oi JOIN products p ON p.id = oi.product_id
            WHERE oi.order_id=:o ORDER BY oi.id
        """), {"o": cart_id}).fetchall()
    total = sum(float(i.price) * i.qty for i in items)
    return {"cart_id": cart_id, "items": [dict(i._mapping) for i in items], "total": total}

@app.post("/cart/items")
def add_to_cart(item: CartItemIn, authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    r = httpx.get(f"{PRODUCTS_URL}/products/{item.product_id}", timeout=5)
    if r.status_code != 200:
        raise HTTPException(400, "product not found")
    product = r.json()
    cart_id = _get_or_create_cart(uid)
    with engine.begin() as c:
        existing = c.execute(text(
            "SELECT id, qty FROM order_items WHERE order_id=:o AND product_id=:p"
        ), {"o": cart_id, "p": item.product_id}).fetchone()
        if existing:
            c.execute(text("UPDATE order_items SET qty=qty+:q WHERE id=:i"),
                      {"q": item.qty, "i": existing.id})
        else:
            c.execute(text("""
                INSERT INTO order_items(order_id, product_id, qty, price)
                VALUES (:o,:p,:q,:pr)
            """), {"o": cart_id, "p": item.product_id, "q": item.qty, "pr": product["price"]})
    log.info("cart add user=%s product=%s qty=%s", uid, item.product_id, item.qty)
    return {"ok": True}

@app.delete("/cart/items/{item_id}")
def remove_from_cart(item_id: int, authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    cart_id = _get_or_create_cart(uid)
    with engine.begin() as c:
        c.execute(text("DELETE FROM order_items WHERE id=:i AND order_id=:o"),
                  {"i": item_id, "o": cart_id})
    return {"ok": True}

@app.post("/cart/checkout")
async def checkout(authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    cart_id = _get_or_create_cart(uid)
    with engine.begin() as c:
        items = c.execute(text("SELECT id, product_id, qty, price FROM order_items WHERE order_id=:o"),
                          {"o": cart_id}).fetchall()
    if not items:
        raise HTTPException(400, "cart is empty")
    for it in items:
        r = httpx.post(f"{PRODUCTS_URL}/products/{it.product_id}/reserve",
                       params={"qty": it.qty}, timeout=5)
        if r.status_code != 200:
            raise HTTPException(409, f"cannot reserve product {it.product_id}")
    total = sum(float(i.price) * i.qty for i in items)
    with engine.begin() as c:
        c.execute(text("""
            UPDATE orders SET status='in_transit', is_cart=FALSE, total=:t WHERE id=:i
        """), {"t": total, "i": cart_id})
    log.info("NOTIFICATION: checkout order=%s user=%s total=%s status=in_transit",
             cart_id, uid, total)
    
    # ОТПРАВЛЯЕМ УВЕДОМЛЕНИЕ ВСЕМ КЛИЕНТАМ
    await manager.broadcast(f"НОВЫЙ ЗАКАЗ: #{cart_id} на сумму {total} ₽")
    
    return {"order_id": cart_id, "status": "in_transit", "total": total}

@app.get("/my/orders")
def my_orders(authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    with engine.begin() as c:
        rows = c.execute(text("""
            SELECT o.id, o.total, o.status, o.created_at,
                   COALESCE(SUM(oi.qty), o.qty) AS items_count
            FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
            WHERE o.user_id=:u AND o.is_cart=FALSE
            GROUP BY o.id ORDER BY o.id DESC
        """), {"u": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.put("/orders/{oid}/status")
async def set_status(oid: int, s: StatusIn):
    if s.status not in ("cart", "in_transit", "delivered"):
        raise HTTPException(400, "bad status")
    with engine.begin() as c:
        c.execute(text("UPDATE orders SET status=:s WHERE id=:i"), {"s": s.status, "i": oid})
    log.info("status change order=%s -> %s", oid, s.status)
    
    # ОТПРАВЛЯЕМ УВЕДОМЛЕНИЕ О СМЕНЕ СТАТУСА
    await manager.broadcast(f"СТАТУС ЗАКАЗА #{oid} ИЗМЕНЕН НА: {s.status}")
    
    return {"ok": True, "status": s.status}

@app.delete("/my/orders")
def clear_my_orders(authorization: str = Header(None)):
    uid = uid_from_token(authorization)
    with engine.begin() as c:
        c.execute(text("UPDATE orders SET user_id = -1 WHERE user_id = :u AND is_cart = FALSE"), {"u": uid})
    log.info("cleared orders for user=%s", uid)
    return {"ok": True}

@app.get("/orders/all")
def all_orders(authorization: str = Header(None)):
    token = (authorization or "").replace("Bearer ", "")
    if not token:
        raise HTTPException(401, "Не авторизован")
        
    with engine.begin() as c:
        admin = c.execute(text("SELECT id FROM users WHERE token=:t AND is_admin=TRUE"), {"t": token}).fetchone()
        if not admin:
            raise HTTPException(403, "Доступ только для администратора")
            
        rows = c.execute(text("""
            SELECT o.id, o.user_id, u.name AS user_name, o.total, o.status, o.created_at
            FROM orders o LEFT JOIN users u ON u.id = o.user_id
            WHERE o.is_cart = FALSE
            ORDER BY o.id DESC
        """)).fetchall()
    return [dict(r._mapping) for r in rows]

@app.get("/orders/{oid}")
def get_order(oid: int):
    with engine.begin() as c:
        row = c.execute(text("SELECT id,user_id,product_id,qty,total,status FROM orders WHERE id=:i"),
                        {"i": oid}).fetchone()
    if not row:
        raise HTTPException(404, "order not found")
    return dict(row._mapping)