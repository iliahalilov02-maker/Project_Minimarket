import { useState, useEffect } from 'react';
import { api } from './api';

const STATUS_LABEL = {
  cart: 'В корзине',
  in_transit: 'В пути',
  delivered: 'Доставлен в ПВЗ',
};

export default function Orders({ me, onAuth }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!me) { setLoading(false); return; }
    try { setOrders(await api.getMyOrders()); }
    catch (e) { alert(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [me]);

  async function markDelivered(id) {
    try { await api.setOrderStatus(id, 'delivered'); await load(); }
    catch (e) { alert(e.message); }
  }

  async function clearOrders() {
    if (!window.confirm('Вы уверены, что хотите очистить историю заказов?')) return;
    try { 
      await api.clearMyOrders(); 
      await load(); 
    } catch (e) { alert(e.message); }
  }

  if (!me) return <p>Войдите, чтобы увидеть заказы. <button onClick={onAuth}>Войти</button></p>;
  if (loading) return <p>Загрузка...</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ margin: 0 }}>Мои заказы</h2>
        {orders.length > 0 && (
          <button 
            onClick={clearOrders} 
            style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}
          >
            Очистить историю
          </button>
        )}
      </div>

      {orders.length === 0 && <p>Заказов пока нет</p>}
      
      {orders.map(o => (
        <div className="order-row" key={o.id}>
          <div>
            <strong>Заказ №{o.id}</strong> — {o.total} ₽
            <div>Товаров: {o.items_count}</div>
            <div className={`status status-${o.status}`}>{STATUS_LABEL[o.status] || o.status}</div>
          </div>
          {o.status === 'in_transit' && (
            <button onClick={() => markDelivered(o.id)}>Подтвердить получение</button>
          )}
        </div>
      ))}
    </div>
  );
}