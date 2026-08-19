import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { authApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login, isAuthenticated, isAdmin } = useAuth();
  const [email, setEmail] = useState('admin@dentasync.clinic');
  const [password, setPassword] = useState('Admin@123');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  if (isAuthenticated && isAdmin) return <Navigate to="/admin/dashboard" replace />;
  if (isAuthenticated && !isAdmin) return <Navigate to="/unauthorized" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authApi.login(email, password);
      login(data);
      if (!['administrator', 'admin'].includes((data.user.role || '').toLowerCase())) {
        toast.error('Administrator access required for this console.');
        navigate('/unauthorized');
        return;
      }
      toast.success('Welcome to Amethyst Administrative Suite.');
      navigate(data.redirectTo || '/admin/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={onSubmit}>
        <h1>AMETHYST</h1>
        <p className="subtitle">DentaSync Administrative Suite</p>
        <div className="form-field" style={{ marginBottom: 12 }}>
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="form-field" style={{ marginBottom: 18 }}>
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Authenticating…' : 'Sign In to Command Center'}
        </button>
        <p style={{ marginTop: 16, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          Demo admin: admin@dentasync.clinic / Admin@123
        </p>
      </form>
    </div>
  );
}
