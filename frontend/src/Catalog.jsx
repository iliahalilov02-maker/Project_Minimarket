import { useState, useEffect } from 'react';
import { api } from './api';
import ProductModal from './ProductModal';

function Stars({ avg }) {
  const n = Math.round(avg || 0);
  return <span className="stars">{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>;
}

export default function Catalog({ me, onAuth, onCartChange }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState('products');
  
  // Состояние для анимации кнопки "В корзину"
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    setLoading(true);
    api.getProducts(category)
      .then(data => {
        setProducts(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [category]);

  async function add(p) {
    if (!me) return onAuth();
    try {
      await api.addToCart(p.id);
      onCartChange();
      
      // Включаем анимацию
      setAddedId(p.id);
      setTimeout(() => setAddedId(null), 1500); // Через 1.5 сек возвращаем обратно
    } catch (e) { alert(e.message); }
  }

  return (
    <div className={category === 'electronics' ? 'catalog-theme-electronics' : 'catalog-theme-products'}>
      
      <div className="catalog-tabs">
        <button 
          className={category === 'products' ? 'active' : ''} 
          onClick={() => setCategory('products')}
        >
          🍏 Продукты
        </button>
        <button 
          className={category === 'electronics' ? 'active' : ''} 
          onClick={() => setCategory('electronics')}
        >
          🔌 Техника
        </button>
      </div>

      {loading ? (
        <p>Загрузка...</p>
      ) : products.length === 0 ? (
        <p>В этой категории пока нет товаров. Добавьте их через Админ-панель.</p>
      ) : (
        <div className="grid">
          {products.map(p => (
            <div className="card" key={p.id}>
              <img src={p.image_url || `https://picsum.photos/seed/p${p.id}/400/300`} alt={p.title} />
              <div className="body">
                <h3>{p.title}</h3>
                <p className="desc">{p.description || 'Без описания'}</p>
                <div><Stars avg={p.avg_rating} /> ({p.reviews_count})</div>
                <div className="price">{p.price} ₽</div>
                <div className="actions">
                  <button 
                    className={`primary ${addedId === p.id ? 'added' : ''}`} 
                    onClick={() => add(p)}
                    disabled={addedId === p.id}
                  >
                    {addedId === p.id ? '✓ Добавлено' : 'В корзину'}
                  </button>
                  <button className="ghost" onClick={() => setSelected(p.id)}>Описание</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {selected && <ProductModal id={selected} me={me} onClose={() => setSelected(null)} />}
    </div>
  );
}