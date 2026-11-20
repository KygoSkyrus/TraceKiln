export default function StatCard({ label, value, hint, icon: Icon, tone = 'default' }) {
  return (
    <div className={`stat-card stat-card-${tone}`}>
      <div className="stat-card-top">
        <span className="stat-card-label">{label}</span>
        {Icon ? (
          <span className="stat-card-icon">
            <Icon size={18} />
          </span>
        ) : null}
      </div>
      <div className="stat-card-value">{value}</div>
      {hint ? <div className="stat-card-hint">{hint}</div> : null}
    </div>
  );
}
