export default function ProgressBar({ value = 0, tone = 'accent', label }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress">
      {label ? (
        <div className="progress-label">
          <span>{label}</span>
          <span>{safe}%</span>
        </div>
      ) : null}
      <div className="progress-track" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
        <div className={`progress-fill progress-${tone}`} style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}
