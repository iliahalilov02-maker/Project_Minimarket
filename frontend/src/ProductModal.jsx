import { useState, useEffect } from 'react';
import { api } from './api';

export default function ProductModal({ id, me, onClose }) {
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  async function load() {
    try {
      const [p, r] = await Promise.all([api.getProduct(id), api.getReviews(id)]);
      setProduct(p); setReviews(r);
    } catch (e) { console.error(e); }
  }

  useEffect(() => { load(); }, [id]);

  async function submitReview(e) {
    e.preventDefault();
    if (!me) return alert('Войдите, чтобы оставить отзыв');
    setSending(true);
    try {
      await api.addReview(id, rating, text);
      setText('');
      await load();
    } catch (e) { alert(e.message); }
    finally { setSending(false); }
  }

  if (!product) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal wide" onClick={e => e.stopPropagation()}>
        <h2>{product.title}</h2>
        <img className="modal-img" src={product.image_url || `https://picsum.photos/seed/p${id}/600/300`} alt="" />
        
        {/* Блок Описания */}
        <h3 style={{ marginTop: '20px', marginBottom: '8px' }}>Описание</h3>
        <p style={{ color: '#4b5563', lineHeight: '1.6', marginBottom: '16px' }}>
          {product.description || 'Описание отсутствует.'}
        </p>

        <div className="price" style={{ fontSize: '28px', fontWeight: '800', color: '#4d7d6e', marginBottom: '8px' }}>
          {product.price} ₽
        </div>
        
        <div style={{ marginBottom: '16px', fontWeight: '500' }}>
          Средняя оценка: <span className="stars">{'★'.repeat(Math.round(product.avg_rating))}</span> ({product.reviews_count})
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid #e2e5e3', margin: '20px 0' }} />
        
        {/* Блок Отзывов */}
        <h3 style={{ marginBottom: '16px' }}>Отзывы</h3>
        {reviews.length === 0 && <p style={{ color: '#6b7280' }}>Пока нет отзывов. Будьте первым!</p>}
        
        <div style={{ maxHeight: '300px', overflowY: 'auto', marginBottom: '20px' }}>
          {reviews.map(r => (
            <div className="review" key={r.id} style={{ borderBottom: '1px solid #f3f4f6', paddingBottom: '12px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <strong>{r.user_name || 'Пользователь'}</strong>
                <span className="stars">{'★'.repeat(r.rating)}</span>
              </div>
              <p style={{ color: '#4b5563', margin: 0 }}>{r.text}</p>
            </div>
          ))}
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid #e2e5e3', margin: '20px 0' }} />
        
        {/* Форма добавления отзыва */}
        <h3 style={{ marginBottom: '16px' }}>Оставить отзыв</h3>
        {me ? (
          <form onSubmit={submitReview}>
            <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontWeight: '600' }}>Оценка:</label>
              <select 
                value={rating} 
                onChange={e => setRating(+e.target.value)} 
                style={{ width: 'auto', padding: '8px 12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              >
                {[5,4,3,2,1].map(n => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
              </select>
            </div>
            <textarea 
              placeholder="Поделитесь впечатлениями о товаре..." 
              value={text} 
              onChange={e => setText(e.target.value)} 
              required 
              style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #d1d5db', marginBottom: '12px', minHeight: '80px', fontFamily: 'inherit' }}
            />
            <button type="submit" className="primary" disabled={sending} style={{ width: '100%' }}>
              {sending ? 'Отправка...' : 'Отправить отзыв'}
            </button>
          </form>
        ) : (
          <p style={{ color: '#6b7280', background: '#f3f4f6', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
            Пожалуйста, <strong>войдите</strong> в аккаунт, чтобы оставить отзыв.
          </p>
        )}
        
        <button className="close" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}