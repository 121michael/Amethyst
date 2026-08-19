import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login, user, loading, isAdmin } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@dentasync.local');
  const [password, setPassword] = useState('Admin@123');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    if (isAdmin) return <Navigate to="/admin/dashboard" replace />;
    return (
      <Navigate
        to={
          user.role === 'DENTIST'
            ? '/dentist/dashboard'
            : user.role === 'DENTAL_STAFF'
              ? '/staff/dashboard'
              : '/patient/dashboard'
        }
        replace
      />
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { redirectPath } = await login(email, password);
      push('Signed in successfully.');
      navigate(redirectPath);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Login failed';
      push(message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_20%_20%,#7c3aed_0%,transparent_35%),radial-gradient(circle_at_80%_0%,#a78bfa_0%,transparent_30%),linear-gradient(145deg,#2e1065,#4c1d95_45%,#1e1b4b)] px-4">
      <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:22px_22px]" />
      <div className="relative w-full max-w-md animate-fade-up rounded-3xl border border-white/20 bg-white/95 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amethyst-700 to-amethyst-500 text-white shadow-lg shadow-amethyst-500/30">
            <Shield size={26} />
          </div>
          <h1 className="font-display text-3xl font-bold text-amethyst-900">AMETHYST</h1>
          <p className="mt-1 text-sm uppercase tracking-[0.2em] text-amethyst-500">
            Administrative Suite
          </p>
          <p className="mt-3 text-sm text-slate-500">
            Sign in to the DentaSync command center
          </p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2.5 text-sm outline-none ring-amethyst-400 focus:ring-2"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2.5 text-sm outline-none ring-amethyst-400 focus:ring-2"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 py-3 text-sm font-semibold text-white shadow-md shadow-amethyst-500/25 transition hover:brightness-110 disabled:opacity-60"
          >
            {submitting ? 'Authenticating...' : 'Access Command Center'}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-400">
          Demo admin: admin@dentasync.local / Admin@123
        </p>
      </div>
    </div>
  );
}
