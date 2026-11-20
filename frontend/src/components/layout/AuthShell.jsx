import { FlaskConical, ShieldCheck, Activity, Layers3 } from 'lucide-react';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-layout">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <div className="brand-mark brand-mark-lg">
            <FlaskConical size={26} />
          </div>
          <div>
            <div className="brand-name">TraceKiln</div>
            <div className="brand-subtitle">Test case management</div>
          </div>
        </div>
        <div className="auth-hero">
          <h1>Quality work, without the spreadsheet chaos.</h1>
          <p>
            Build reusable test cases, run suites, assign work and watch pass rates improve - all in one
            workspace for your whole QA team.
          </p>
          <ul className="auth-feature-list">
            <li>
              <Layers3 size={18} />
              <span>Organise cases into suites and projects</span>
            </li>
            <li>
              <Activity size={18} />
              <span>Track every execution with an append-only history</span>
            </li>
            <li>
              <ShieldCheck size={18} />
              <span>Role-aware access for admins, leads, testers and viewers</span>
            </li>
          </ul>
        </div>
        <p className="auth-brand-footnote">Plan · Execute · Measure</p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-card-header">
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {children}
          {footer ? <div className="auth-card-footer">{footer}</div> : null}
        </div>
      </section>
    </div>
  );
}
