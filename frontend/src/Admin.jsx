import { useState, useEffect } from 'react';
import { api } from './api';

export default function Admin() {
  const [tab, setTab] = useState('products'); // products | users | orders
  
  // Состояния для товаров
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: '', price: '', stock: '', description: '', image_url: '', category: 'products' });
  const [error, setError] = useState('');

  // Состояние для редактирования товара
  const [editingProduct, setEditingProduct] = useState(null); 

  // Состояния для пользователей и заказов
  const [users, setUsers] = useState([]);
  const [allOrders, setAllOrders] = useState([]);

  async function loadProducts() {
    try { setProducts(await api.getProducts()); } catch (e) { console.error(e); } 
  }
  
  async function loadUsers() {
    try { setUsers(await api.getUsers()); } catch (e) { console.error(e); }
  }
  
  async function loadOrders() {
    try { setAllOrders(await api.getAllOrders()); } catch (e) { console.error(e); }
  }

  useEffect(() => { 
    loadProducts();
    loadUsers();
    loadOrders();
  }, []);

  // --- ДОБАВЛЕНИЕ ТОВАРА ---
  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createProduct({
        ...form, price: parseFloat(form.price), stock: parseInt(form.stock, 10) || 0
      });
      setForm({ title: '', price: '', stock: '', description: '', image_url: '', category: 'products' });
      loadProducts();
    } catch (err) { setError(err.message); }
  }

  // --- РЕДАКТИРОВАНИЕ ТОВАРА ---
  async function handleUpdate(e) {
    e.preventDefault();
    setError('');
    try {
      await api.updateProduct(editingProduct.id, {
        ...editingProduct,
        price: parseFloat(editingProduct.price),
        stock: parseInt(editingProduct.stock, 10) || 0
      });
      setEditingProduct(null); 
      loadProducts();          
    } catch (err) { setError(err.message); }
  }

  // --- УДАЛЕНИЕ ТОВАРА ---
  async function handleDeleteProduct(id) {
    if (!window.confirm('Удалить этот товар?')) return;
    try { await api.deleteProduct(id); loadProducts(); } catch (err) { alert(err.message); }
  }

  // --- ПОЛЬЗОВАТЕЛИ ---
  async function handleToggleRole(id, currentIsAdmin) {
    const action = currentIsAdmin ? 'забрать права администратора у' : 'выдать права администратора';
    if (!window.confirm(`Вы уверены, что хотите ${action} этого пользователя?`)) return;
    try {
      await api.setUserRole(id, !currentIsAdmin);
      await loadUsers();
    } catch (err) { alert(err.message); }
  }

  async function handleDeleteUser(id, name) {
    if (!window.confirm(`Вы уверены, что хотите НАВСЕГДА удалить пользователя ${name}?`)) return;
    try {
      await api.deleteUser(id);
      await loadUsers();
    } catch (err) { alert(err.message); }
  }

  const statusMap = { cart: 'В корзине', in_transit: 'В пути', delivered: 'Доставлен' };

  return (
    <div>
      <h2>Админ-панель</h2>
      
      <div style={{ marginBottom: '24px', display: 'flex', gap: '8px' }}>
        <button className={tab === 'products' ? 'primary' : 'ghost'} onClick={() => setTab('products')}>Товары</button>
        <button className={tab === 'users' ? 'primary' : 'ghost'} onClick={() => setTab('users')}>Пользователи</button>
        <button className={tab === 'orders' ? 'primary' : 'ghost'} onClick={() => setTab('orders')}>Все заказы</button>
      </div>

      {tab === 'products' && (
        <div>
          <div className="admin-form">
            <h3>Добавить товар</h3>
            {error && <div className="error" style={{ color: '#dc2626', marginBottom: '8px', gridColumn: 'span 2' }}>{error}</div>}
            
            {/* ФОРМА ДОБАВЛЕНИЯ (С СЕТКОЙ) */}
            <form onSubmit={handleAdd} className="admin-form-grid">
              <input required placeholder="Название" value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
              <input required type="number" step="0.01" placeholder="Цена (₽)" value={form.price} onChange={e => setForm({...form, price: e.target.value})} />
              <input required type="number" placeholder="Количество на складе" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} />
              
              <select value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
                <option value="products">🍏 Продукты</option>
                <option value="electronics">🔌 Техника</option>
              </select>

              <input className="form-full" placeholder="Ссылка на картинку (необязательно)" value={form.image_url} onChange={e => setForm({...form, image_url: e.target.value})} />
              <textarea className="form-full" placeholder="Описание" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
              
              <button type="submit" className="primary form-full" style={{ marginTop: '10px' }}>Создать товар</button>
            </form>
          </div>
          
          <div className="admin-list">
            <h3>Список товаров ({products.length})</h3>
            {products.length === 0 && <p>Товаров пока нет.</p>}
            {products.map(p => (
              <div key={p.id} className="admin-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <strong>[{p.id}] {p.title}</strong> — {p.price} ₽ (остаток: {p.stock})
                  <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                    {p.category === 'electronics' ? '🔌 Техника' : '🍏 Продукты'} | {p.description}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    onClick={() => { setEditingProduct(p); setError(''); }}
                    style={{ background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                  >
                    Редактировать
                  </button>
                  <button 
                    onClick={() => handleDeleteProduct(p.id)} 
                    style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="admin-list">
          <h3>Пользователи системы</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,.1)' }}>
            <thead style={{ background: '#f3f4f6', textAlign: 'left' }}>
              <tr>
                <th style={{ padding: '12px' }}>ID</th>
                <th style={{ padding: '12px' }}>Логин</th>
                <th style={{ padding: '12px' }}>Статус</th>
                <th style={{ padding: '12px' }}>Роль</th>
                <th style={{ padding: '12px' }}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} style={{ borderTop: '1px solid #eee' }}>
                  <td style={{ padding: '12px' }}>{u.id}</td>
                  <td style={{ padding: '12px', fontWeight: 'bold' }}>{u.name}</td>
                  <td style={{ padding: '12px', color: u.is_online ? '#059669' : '#6b7280' }}>
                    {u.is_online ? '🟢 В сети' : '⚪ Не в сети'}
                  </td>
                  <td style={{ padding: '12px' }}>
                    {u.is_admin ? '👑 Админ' : 'Покупатель'}
                  </td>
                  <td style={{ padding: '12px', display: 'flex', gap: '8px' }}>
                    <button 
                      onClick={() => handleToggleRole(u.id, u.is_admin)}
                      style={{ 
                        background: u.is_admin ? '#fef3c7' : '#eff6ff', 
                        color: u.is_admin ? '#92400e' : '#2563eb',
                        border: `1px solid ${u.is_admin ? '#fcd34d' : '#bfdbfe'}`,
                        padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px'
                      }}
                    >
                      {u.is_admin ? 'Забрать админку' : 'Сделать админом'}
                    </button>
                    <button 
                      onClick={() => handleDeleteUser(u.id, u.name)}
                      style={{ 
                        background: '#fee2e2', color: '#dc2626', 
                        border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px'
                      }}
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="admin-list">
          <h3>Все заказы пользователей</h3>
          {allOrders.length === 0 && <p>Заказов нет.</p>}
          {allOrders.map(o => (
            <div key={o.id} className="admin-row" style={{ display: 'block', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <strong>Заказ №{o.id} от {o.user_name || 'Удаленный пользователь'}</strong>
                <span style={{ fontWeight: 'bold' }}>{o.total} ₽</span>
              </div>
              <div style={{ fontSize: '14px', color: '#6b7280' }}>
                Статус: <span className={`status status-${o.status}`} style={{ padding: '2px 8px' }}>{statusMap[o.status]}</span>
                <span style={{ marginLeft: '16px' }}>Дата: {new Date(o.created_at).toLocaleString('ru-RU')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО РЕДАКТИРОВАНИЯ ТОВАРА */}
      {editingProduct && (
        <div className="modal-overlay" onClick={() => setEditingProduct(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Редактировать товар #{editingProduct.id}</h2>
            {error && <div className="error" style={{ color: '#dc2626', marginBottom: '12px' }}>{error}</div>}
            
            <form onSubmit={handleUpdate} className="admin-form-grid">
              <input required value={editingProduct.title} onChange={e => setEditingProduct({...editingProduct, title: e.target.value})} placeholder="Название" />
              <input required type="number" step="0.01" value={editingProduct.price} onChange={e => setEditingProduct({...editingProduct, price: e.target.value})} placeholder="Цена" />
              <input required type="number" value={editingProduct.stock} onChange={e => setEditingProduct({...editingProduct, stock: e.target.value})} placeholder="Количество" />
              
              <select value={editingProduct.category || 'products'} onChange={e => setEditingProduct({...editingProduct, category: e.target.value})}>
                <option value="products">🍏 Продукты</option>
                <option value="electronics">🔌 Техника</option>
              </select>

              <input className="form-full" value={editingProduct.image_url || ''} onChange={e => setEditingProduct({...editingProduct, image_url: e.target.value})} placeholder="Ссылка на картинку" />
              <textarea className="form-full" value={editingProduct.description || ''} onChange={e => setEditingProduct({...editingProduct, description: e.target.value})} placeholder="Описание" />
              
              <div className="form-full" style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                <button type="submit" className="primary" style={{ flex: 1 }}>Сохранить</button>
                <button type="button" className="ghost" onClick={() => setEditingProduct(null)} style={{ flex: 1 }}>Отмена</button>
              </div>
            </form>
            <button className="close" onClick={() => setEditingProduct(null)}>✕</button>
          </div>
        </div>
      )}
    </div>
  );
}