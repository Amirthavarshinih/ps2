import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User, ShieldCheck } from 'lucide-react';

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (username.trim() === 'admin' && password === 'admin123') {
      const userData = {
        username: 'admin',
        name: 'S&OP Director',
        role: 'Global Planner',
        loggedInAt: new Date().toISOString()
      };
      localStorage.setItem('trendwear_user', JSON.stringify(userData));
      onLoginSuccess(userData);
    } else {
      setError('Invalid credentials. Please use demo username: admin and password: admin123');
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-icon">TW</div>
          <h2>TrendWear Apparel</h2>
          <p>Integrated S&OP Decision-Support System</p>
        </div>

        <div className="demo-hint">
          <ShieldCheck size={16} style={{ marginBottom: '-2px', marginRight: '6px' }} />
          <strong>Demo Login Credentials</strong>
          <div style={{ marginTop: '4px', fontSize: '11.5px', opacity: 0.9 }}>
            Username: <code>admin</code> &nbsp;|&nbsp; Password: <code>admin123</code>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <div style={{ position: 'relative' }}>
              <User size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748b' }} />
              <input
                id="username"
                type="text"
                className="form-input"
                style={{ paddingLeft: '38px' }}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username (admin)"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748b' }} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                style={{ paddingLeft: '38px', paddingRight: '38px' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (admin123)"
                required
              />
              <button
                type="button"
                className="btn-toggle-pw"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '10px',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '2px'
                }}
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            Sign In to Workspace
          </button>
        </form>

        <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
          Decision-Support Platform for 6-Week Launch Cycles
        </div>
      </div>
    </div>
  );
}
