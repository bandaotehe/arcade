import { useState } from 'react';

interface Props {
  onEnter: (username: string) => void;
}

export function UserGate({ onEnter }: Props) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const trimmed = username.trim();
    if (!trimmed) {
      setError('请输入用户名');
      return;
    }
    if (trimmed.length > 12) {
      setError('用户名最多12个字符');
      return;
    }
    onEnter(trimmed);
  };

  return (
    <div className="lobby">
      <div className="arcade-cabinet">
        <div className="crt-screen">
          <div className="screen-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
            <div className="neon-title" style={{ fontSize: 24 }}>WELCOME</div>
            <div className="neon-line" />
            <div style={{ color: '#fff', fontSize: 14, marginTop: 10 }}>输入用户名开始游戏</div>
            <input
              type="text"
              value={username}
              onChange={e => { setUsername(e.target.value); setError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              placeholder="用户名"
              maxLength={12}
              autoFocus
              style={{
                background: '#111',
                border: '2px solid #0ff',
                color: '#0ff',
                padding: '10px 20px',
                fontSize: 18,
                textAlign: 'center',
                outline: 'none',
                fontFamily: 'inherit',
              }}
            />
            {error && <div style={{ color: '#f44', fontSize: 12 }}>{error}</div>}
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              style={{ fontSize: 16, padding: '10px 40px' }}
            >
              进入游戏
            </button>
            <div style={{ color: '#888', fontSize: 11, marginTop: 10 }}>
              首次进入赠送 2000 金币
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
