import os, hashlib, secrets
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy import create_engine, text
import logging

logging.basicConfig(level=logging.INFO, format="%(asctime)s [users] %(message)s")
log = logging.getLogger("users")

engine = create_engine(os.getenv("DATABASE_URL"), pool_pre_ping=True)
app = FastAPI(title="Users Service")

class RegisterIn(BaseModel):
    name: str
    password: str

class LoginIn(BaseModel):
    name: str
    password: str

def hpwd(p: str) -> str:
    return hashlib.sha256(p.encode()).hexdigest()

@app.on_event("startup")
def init_db():
    with engine.begin() as c:
        c.execute(text("""
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name TEXT UNIQUE NOT NULL
            );
            ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS token TEXT;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE; 
        """))
    log.info("users table ready")

@app.get("/health")
def health():
    return {"status": "ok", "service": "users"}

@app.post("/users/register")
def register(u: RegisterIn):
    with engine.begin() as c:
        exists = c.execute(text("SELECT id FROM users WHERE name=:n"), {"n": u.name}).fetchone()
        if exists:
            raise HTTPException(409, "user already exists")
        row = c.execute(
            text("INSERT INTO users(name, password_hash) VALUES (:n,:p) RETURNING id,name"),
            {"n": u.name, "p": hpwd(u.password)},
        ).fetchone()
    log.info("registered user id=%s name=%s", row.id, row.name)
    return {"id": row.id, "name": row.name}

@app.post("/users/login")
def login(u: LoginIn):
    with engine.begin() as c:
        row = c.execute(
            text("SELECT id, name, password_hash, is_admin FROM users WHERE name=:n"),
            {"n": u.name},
        ).fetchone()
        if not row or row.password_hash != hpwd(u.password):
            raise HTTPException(401, "invalid credentials")
        token = secrets.token_hex(16)
        c.execute(text("UPDATE users SET token=:t WHERE id=:i"), {"t": token, "i": row.id})
    log.info("login user id=%s", row.id)
    return {"id": row.id, "name": row.name, "token": token, "is_admin": row.is_admin}

@app.post("/users/logout")
def logout(authorization: str = Header(default="")):
    token = authorization.replace("Bearer ", "")
    with engine.begin() as c:
        c.execute(text("UPDATE users SET token=NULL WHERE token=:t"), {"t": token})
    return {"ok": True}

@app.get("/users/{user_id}")
def get_user(user_id: int):
    with engine.begin() as c:
        row = c.execute(text("SELECT id, name FROM users WHERE id=:i"), {"i": user_id}).fetchone()
    if not row:
        raise HTTPException(404, "user not found")
    return {"id": row.id, "name": row.name}

@app.get("/users")
def list_users(authorization: str = Header(default="")):
    # Проверка, что запрос делает админ (упрощенно, по токену)
    token = authorization.replace("Bearer ", "")
    with engine.begin() as c:
        admin = c.execute(text("SELECT id FROM users WHERE token=:t AND is_admin=TRUE"), {"t": token}).fetchone()
        if not admin:
            raise HTTPException(403, "admin only")
        
        users = c.execute(text("SELECT id, name, is_admin, (token IS NOT NULL) as is_online, LEFT(password_hash, 8) || '...' as pwd_hash FROM users ORDER BY id")).fetchall()
    return [dict(u._mapping) for u in users]

class RoleIn(BaseModel):
    is_admin: bool

@app.put("/users/{user_id}/role")
def set_user_role(user_id: int, r: RoleIn, authorization: str = Header(default="")):
    token = authorization.replace("Bearer ", "")
    with engine.begin() as c:
        # Проверяем, что запрос делает админ
        admin = c.execute(text("SELECT id FROM users WHERE token=:t AND is_admin=TRUE"), {"t": token}).fetchone()
        if not admin:
            raise HTTPException(403, "admin only")
        
        if admin.id == user_id and not r.is_admin:
            raise HTTPException(400, "Нельзя забрать права у самого себя")

        c.execute(text("UPDATE users SET is_admin=:r WHERE id=:i"), {"r": r.is_admin, "i": user_id})
    log.info("user role changed id=%s is_admin=%s", user_id, r.is_admin)
    return {"ok": True}

@app.delete("/users/{user_id}")
def delete_user(user_id: int, authorization: str = Header(default="")):
    token = authorization.replace("Bearer ", "")
    with engine.begin() as c:
        admin = c.execute(text("SELECT id FROM users WHERE token=:t AND is_admin=TRUE"), {"t": token}).fetchone()
        if not admin:
            raise HTTPException(403, "admin only")
            
        if admin.id == user_id:
            raise HTTPException(400, "Нельзя удалить самого себя")
            
        # Удаляем пользователя
        res = c.execute(text("DELETE FROM users WHERE id=:i"), {"i": user_id})
        if res.rowcount == 0:
            raise HTTPException(404, "user not found")
        
        # (Опционально) Можно также скрыть его заказы, чтобы они не висели в админке
        c.execute(text("UPDATE orders SET user_id = -1 WHERE user_id = :i"), {"i": user_id})
        
    log.info("user deleted id=%s", user_id)
    return {"ok": True}