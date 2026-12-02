import os
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy import create_engine, text
import logging

logging.basicConfig(level=logging.INFO, format="%(asctime)s [products] %(message)s")
log = logging.getLogger("products")

engine = create_engine(os.getenv("DATABASE_URL"), pool_pre_ping=True)
app = FastAPI(title="Products Service")

class ProductIn(BaseModel):
    title: str
    price: float
    stock: int = 10
    description: str = ""
    image_url: str = ""
    category: str = "products"

class ReviewIn(BaseModel):
    user_id: int
    rating: int
    text: str = ""

def current_user(authorization: str) -> int | None:
    token = (authorization or "").replace("Bearer ", "")
    if not token:
        return None
    with engine.begin() as c:
        row = c.execute(text("SELECT id FROM users WHERE token=:t"), {"t": token}).fetchone()
    return row.id if row else None

@app.on_event("startup")
def init_db():
    with engine.begin() as c:
        c.execute(text("""
            CREATE TABLE IF NOT EXISTS products (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                price NUMERIC(10,2) NOT NULL,
                stock INT NOT NULL DEFAULT 0
            );
            ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
            ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';
            ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'products';
            CREATE TABLE IF NOT EXISTS reviews (
                id SERIAL PRIMARY KEY,
                product_id INT NOT NULL,
                user_id INT NOT NULL,
                rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
                text TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT NOW(),
                UNIQUE (product_id, user_id)
            );
        """))
    log.info("products & reviews ready")

@app.get("/health")
def health():
    return {"status": "ok", "service": "products"}

# --- СПИСОК ТОВАРОВ (С ФИЛЬТРОМ) ---
@app.get("/products")
def list_products(category: str = None):
    with engine.begin() as c:
        if category:
            rows = c.execute(text("""
                SELECT p.id, p.title, p.price, p.stock, p.description, p.image_url, p.category,
                       COALESCE(AVG(r.rating), 0)::float AS avg_rating,
                       COUNT(r.id) AS reviews_count
                FROM products p LEFT JOIN reviews r ON r.product_id = p.id
                WHERE p.category = :cat
                GROUP BY p.id ORDER BY p.id
            """), {"cat": category}).fetchall()
        else:
            rows = c.execute(text("""
                SELECT p.id, p.title, p.price, p.stock, p.description, p.image_url, p.category,
                       COALESCE(AVG(r.rating), 0)::float AS avg_rating,
                       COUNT(r.id) AS reviews_count
                FROM products p LEFT JOIN reviews r ON r.product_id = p.id
                GROUP BY p.id ORDER BY p.id
            """)).fetchall()
    return [dict(r._mapping) for r in rows]

# --- СОЗДАНИЕ ТОВАРА ---
@app.post("/products")
def create_product(p: ProductIn):
    with engine.begin() as c:
        row = c.execute(
            text("""INSERT INTO products(title, price, stock, description, image_url, category)
                    VALUES (:t,:p,:s,:d,:i,:c)
                    RETURNING id,title,price,stock,description,image_url,category"""),
            {"t": p.title, "p": p.price, "s": p.stock, "d": p.description, "i": p.image_url, "c": p.category},
        ).fetchone()
    log.info("created product id=%s", row.id)
    return dict(row._mapping)

# --- ПОЛУЧЕНИЕ ОДНОГО ТОВАРА ---
@app.get("/products/{pid}")
def get_product(pid: int):
    with engine.begin() as c:
        row = c.execute(text("""
            SELECT p.id, p.title, p.price, p.stock, p.description, p.image_url, p.category,
                   COALESCE(AVG(r.rating), 0)::float AS avg_rating,
                   COUNT(r.id) AS reviews_count
            FROM products p LEFT JOIN reviews r ON r.product_id = p.id
            WHERE p.id=:i
            GROUP BY p.id
        """), {"i": pid}).fetchone()
    if not row:
        raise HTTPException(404, "product not found")
    return dict(row._mapping)

# --- ОТЗЫВЫ ---
@app.get("/products/{pid}/reviews")
def list_reviews(pid: int):
    with engine.begin() as c:
        rows = c.execute(text("""
            SELECT r.id, r.user_id, u.name AS user_name, r.rating, r.text, r.created_at
            FROM reviews r LEFT JOIN users u ON u.id = r.user_id
            WHERE r.product_id=:i ORDER BY r.created_at DESC
        """), {"i": pid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.post("/products/{pid}/reviews")
def add_review(pid: int, rv: ReviewIn, authorization: str = Header(default="")):
    uid = current_user(authorization)
    if not uid:
        raise HTTPException(401, "login required")
    if not (1 <= rv.rating <= 5):
        raise HTTPException(400, "rating must be 1..5")
    with engine.begin() as c:
        exists = c.execute(text("SELECT id FROM reviews WHERE product_id=:p AND user_id=:u"),
                           {"p": pid, "u": uid}).fetchone()
        if exists:
            c.execute(text("UPDATE reviews SET rating=:r, text=:t WHERE id=:i"),
                      {"r": rv.rating, "t": rv.text, "i": exists.id})
        else:
            c.execute(text("INSERT INTO reviews(product_id,user_id,rating,text) VALUES (:p,:u,:r,:t)"),
                      {"p": pid, "u": uid, "r": rv.rating, "t": rv.text})
    log.info("review product=%s user=%s rating=%s", pid, uid, rv.rating)
    return {"ok": True}

# --- РЕЗЕРВИРОВАНИЕ (ДЛЯ КОРЗИНЫ) ---
@app.post("/products/{pid}/reserve")
def reserve(pid: int, qty: int = 1):
    with engine.begin() as c:
        row = c.execute(text("SELECT stock FROM products WHERE id=:i FOR UPDATE"), {"i": pid}).fetchone()
        if not row or row.stock < qty:
            raise HTTPException(409, "not enough stock")
        c.execute(text("UPDATE products SET stock = stock - :q WHERE id=:i"), {"q": qty, "i": pid})
    log.info("reserved %s of product %s", qty, pid)
    return {"reserved": qty, "product_id": pid}

# --- УДАЛЕНИЕ ---
@app.delete("/products/{pid}")
def delete_product(pid: int):
    with engine.begin() as c:
        c.execute(text("DELETE FROM reviews WHERE product_id=:i"), {"i": pid})
        res = c.execute(text("DELETE FROM products WHERE id=:i"), {"i": pid})
        if res.rowcount == 0:
            raise HTTPException(404, "product not found")
    log.info("deleted product id=%s", pid)
    return {"ok": True}

# --- ОБНОВЛЕНИЕ ---
@app.put("/products/{pid}")
def update_product(pid: int, p: ProductIn):
    with engine.begin() as c:
        row = c.execute(text("""
            UPDATE products SET title=:t, price=:p, stock=:s, description=:d, image_url=:i, category=:c
            WHERE id=:id RETURNING id
        """), {"t": p.title, "p": p.price, "s": p.stock, "d": p.description, "i": p.image_url, "c": p.category, "id": pid}).fetchone()
        if not row:
            raise HTTPException(404, "product not found")
    log.info("updated product id=%s", pid)
    return {"ok": True}