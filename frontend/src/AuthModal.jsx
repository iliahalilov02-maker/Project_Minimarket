import { useState } from 'react';
import { api } from './api';

export default function AuthModal({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (mode === 'register') {
        await api.register(name, password);
        setMode('login');
        setError('Аккаунт создан! Теперь нажмите "Войти"');
      } else {
        const data = await api.login(name, password);
        onSuccess({ id: data.id, name: data.name, token: data.token, is_admin: data.is_admin });
      }
    } catch (err) { 
      setError(err.message); 
    } finally { 
      setLoading(false); 
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>{mode === 'login' ? 'Вход' : 'Регистрация'}</h2>
        
        <form onSubmit={submit}>
          <input 
            placeholder="Введите имя (логин)" 
            value={name} 
            onChange={e => setName(e.target.value)} 
            required 
          />
          <input 
            type="password" 
            placeholder="Введите пароль" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            required 
          />
          
          {error && <div className="error" style={{ marginBottom: '12px', color: error.includes('создан') ? 'green' : '#dc2626' }}>{error}</div>}
          
          <button type="submit" className="primary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Загрузка...' : (mode === 'login' ? 'Войти' : 'Зарегистрироваться')}
          </button>
        </form>

        <button className="link" style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', marginTop: '16px', display: 'block', width: '100%', textAlign: 'center' }} 
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
          {mode === 'login' ? 'Нет аккаунта? Регистрация' : 'Уже есть аккаунт? Вход'}
        </button>
        
        <button className="close" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}