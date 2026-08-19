export default function DashboardCard({ icon: Icon, label, value, accent = '#7c3aed' }) {
  return (
    <article className="dashboard-card">
      <div className="icon-wrap" style={{ background: `${accent}18`, color: accent }}>
        {Icon ? <Icon size={22} /> : null}
      </div>
      <div>
        <p className="label">{label}</p>
        <p className="value">{value}</p>
      </div>
    </article>
  );
}
