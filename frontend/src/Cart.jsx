import { useState, useEffect } from 'react';
import { api } from './api';

export default function Cart({ me, onAuth, onCartChange }) {
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!me) { setLoading(false); return; }
    try { setCart(await api.getCart()); }
    catch (e) { alert(e.message); }
    finally { setLoading(false); }
  }

    useEffect(() => {
    let isMounted = true;
    
    async function init() {
      if (!me) {
        if (isMounted) setLoading(false);
        return;
      }
      try {
        const data = await api.getCart();
        if (isMounted) setCart(data);
      } catch (e) {
        if (isMounted) alert(e.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    init();
    return () => { isMounted = false; };
  }, [me]);

  async function remove(id) {
    try { await api.removeFromCart(id); await load(); onCartChange(); }
    catch (e) { alert(e.message); }
  }

  async function checkout() {
    try {
      const res = await api.checkout();
      alert(`Заказ №${res.order_id} оформлен! Статус: в пути`);
      await load(); onCartChange();
    } catch (e) { alert(e.message); }
  }

  if (!me) return <p>Войдите, чтобы увидеть корзину. <button onClick={onAuth}>Войти</button></p>;
  if (loading) return <p>Загрузка...</p>;

  return (
    <div>
      <h2>Корзина</h2>
      {cart.items.length === 0 && <p>Корзина пуста</p>}
      {cart.items.map(item => (
        <div className="cart-row" key={item.id}>
          <img src={item.image_url || `https://picsum.photos/seed/p${item.product_id}/60/60`} alt="" />
          <div style={{ flex: 1 }}>
            <strong>{item.title}</strong>
            <div>{item.price} ₽ × {item.qty}</div>
          </div>
          <button onClick={() => remove(item.id)}>Удалить</button>
        </div>
      ))}
      {cart.items.length > 0 && (
        <>
          <div className="cart-total">Итого: {cart.total} ₽</div>
          <button className="primary big" onClick={checkout}>Оформить заказ</button>
        </>
      )}
    </div>
  );
}