import { useState, useEffect, useCallback } from 'react';
import { api } from './api';
import Catalog from './Catalog';
import Cart from './Cart';
import Orders from './Orders';
import AuthModal from './AuthModal';
import Admin from './Admin';
import './App.css';

export default function App() {
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('me') || 'null'));
  const [page, setPage] = useState('catalog');
  const [showAuth, setShowAuth] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  
  // Состояние для скролла
  const [scrolled, setScrolled] = useState(false);
  
  // Состояние для уведомлений WebSocket
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);

  // Эффект для отслеживания скролла
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Эффект для WebSocket
  useEffect(() => {
    // Подключаемся к WebSocket через Nginx Gateway
    const ws = new WebSocket('ws://localhost:8080/orders/ws');

    ws.onopen = () => console.log('WebSocket подключен');
    
    ws.onmessage = (event) => {
      // Показываем уведомление
      setToastMessage(event.data);
      setShowToast(true);
      
      // Скрываем через 4 секунды
      setTimeout(() => {
        setShowToast(false);
      }, 4000);
    };

    ws.onerror = (error) => console.error('WebSocket ошибка:', error);
    
    // При размонтировании закрываем соединение
    return () => ws.close();
  }, []);

  function updateMe(v) {
    setMe(v);
    if (v) localStorage.setItem('me', JSON.stringify(v));
    else localStorage.removeItem('me');
  }

  const refreshCart = useCallback(async () => {
    if (!me) { setCartCount(0); return; }
    try {
      const c = await api.getCart();
      setCartCount(c.items.reduce((s, i) => s + i.qty, 0));
    } catch { setCartCount(0); }
  }, [me]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refreshCart(); }, [refreshCart, page]);

  async function handleLogout() {
    try { await api.logout(); } catch { 
      // ignore
    }
    updateMe(null);
    setPage('catalog');
  }

  return (
    <div className="app" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Добавляем класс header-scrolled, когда страница прокручена */}
      <header className={scrolled ? 'header-scrolled' : ''}>
        <div className="logo" onClick={() => setPage('catalog')}>🛒 Минимаркет</div>
        <nav>
          <button onClick={() => setPage('catalog')}>Каталог</button>
          <button onClick={() => setPage('cart')}>Корзина <span className="badge-count">{cartCount}</span></button>
          <button onClick={() => setPage('orders')}>Мои заказы</button>
          
          {me?.is_admin && (
            <button onClick={() => setPage('admin')} style={{ background: '#b45309', borderColor: '#b45309', color: '#fff' }}>
              ⚙️ Админка
            </button>
          )}

          {me ? (
            <span className="user-info">👤 {me.name} <button onClick={handleLogout}>Выйти</button></span>
          ) : (
            <button onClick={() => setShowAuth(true)}>Войти / Регистрация</button>
          )}
        </nav>
      </header>

      <main style={{ flex: 1 }}>
        {page === 'catalog' && <Catalog me={me} onAuth={() => setShowAuth(true)} onCartChange={refreshCart} />}
        {page === 'cart' && <Cart me={me} onAuth={() => setShowAuth(true)} onCartChange={refreshCart} />}
        {page === 'orders' && <Orders me={me} onAuth={() => setShowAuth(true)} />}
        {page === 'admin' && me?.is_admin && <Admin />}
      </main>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(user) => { updateMe(user); setShowAuth(false); }}
        />
      )}

      {/* УВЕДОМЛЕНИЕ WEBSOCKET (Toast) */}
      {showToast && (
        <div style={{
          position: 'fixed',
          bottom: '30px',
          right: '30px',
          background: '#1e1e2d',
          color: '#fff',
          padding: '16px 24px',
          borderRadius: '12px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          zIndex: 1000,
          animation: 'slideIn 0.3s ease-out',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '15px',
          fontWeight: '500'
        }}>
          <span>🔔</span>
          {toastMessage}
        </div>
      )}

      {/* ФУТЕР */}
      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-section">
            <h4>🛒 Минимаркет</h4>
            <p>Свежие продукты и качественная техника с доставкой в пункт выдачи. Работаем для вас каждый день.</p>
          </div>
          
          <div className="footer-section">
            <h4>Покупателям</h4>
            <ul>
              <li><a href="#" onClick={(e) => { e.preventDefault(); setPage('catalog'); window.scrollTo(0,0); }}>Каталог</a></li>
              <li><a href="#" onClick={(e) => { e.preventDefault(); setPage('cart'); window.scrollTo(0,0); }}>Корзина</a></li>
              <li><a href="#" onClick={(e) => { e.preventDefault(); setPage('orders'); window.scrollTo(0,0); }}>Мои заказы</a></li>
            </ul>
          </div>
          
          <div className="footer-section">
            <h4>Контакты</h4>
            <ul>
              <li>📞 8 (800) 555-35-35</li>
              <li>✉️ support@minimarket.ru</li>
              <li>📍 г. Москва, ул. Тверская, д. 1</li>
            </ul>
          </div>
        </div>
        
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} Минимаркет. Все права защищены.</p>
          <p>Учебный проект на React + FastAPI + Docker</p>
        </div>
      </footer>
    </div>
  );
}