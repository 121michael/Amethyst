import { format } from 'date-fns';
import { Menu, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AdminHeader({ title, onMenuToggle }) {
  const navigate = useNavigate();
  const today = format(new Date(), "EEEE, MMMM d, yyyy");

  return (
    <header className="admin-header">
      <div className="admin-header-left">
        <button type="button" className="hamburger" onClick={onMenuToggle} aria-label="Toggle navigation">
          <Menu size={20} />
        </button>
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-date">{today}</p>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => navigate('/admin/audit-logs')}
      >
        <ShieldCheck size={16} />
        Run Security Audit
      </button>
    </header>
  );
}
