export default function Field({ label, htmlFor, error, hint, required, children, className = '' }) {
  return (
    <div className={`field ${error ? 'field-error' : ''} ${className}`.trim()}>
      {label ? (
        <label htmlFor={htmlFor} className="field-label">
          {label}
          {required ? <span className="required" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <p className="field-message error">{error}</p> : hint ? <p className="field-message">{hint}</p> : null}
    </div>
  );
}
