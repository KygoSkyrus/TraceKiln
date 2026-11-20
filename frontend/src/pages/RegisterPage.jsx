import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell';
import Field from '../components/common/Field';
import Button from '../components/common/Button';
import { useAuth } from '../contexts/AuthContext';
import { getErrorMessage } from '../utils/errors';

const PASSWORD_RULES = [
  { test: (value) => value.length >= 8, label: 'At least 8 characters' },
  { test: (value) => /[a-z]/.test(value), label: 'One lowercase letter' },
  { test: (value) => /[A-Z]/.test(value), label: 'One uppercase letter' },
  { test: (value) => /[0-9]/.test(value), label: 'One number' },
  { test: (value) => /[^A-Za-z0-9]/.test(value), label: 'One special character' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address';
    if (!PASSWORD_RULES.every((rule) => rule.test(form.password))) {
      next.password = 'Password does not meet the requirements';
    }
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/', { replace: true });
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create an account"
      subtitle="New accounts start with the tester role."
      footer={
        <span>
          Already have an account? <Link to="/login">Sign in</Link>
        </span>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {apiError ? <div className="alert alert-error">{apiError}</div> : null}
        <Field label="Full name" htmlFor="name" error={errors.name} required>
          <input id="name" value={form.name} onChange={update('name')} placeholder="Ada Lovelace" autoComplete="name" />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email} required>
          <input
            id="email"
            type="email"
            value={form.email}
            onChange={update('email')}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} required>
          <input
            id="password"
            type="password"
            value={form.password}
            onChange={update('password')}
            placeholder="Create a strong password"
            autoComplete="new-password"
          />
        </Field>
        <ul className="password-rules">
          {PASSWORD_RULES.map((rule) => (
            <li key={rule.label} className={rule.test(form.password) ? 'rule-met' : ''}>
              {rule.label}
            </li>
          ))}
        </ul>
        <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword} required>
          <input
            id="confirmPassword"
            type="password"
            value={form.confirmPassword}
            onChange={update('confirmPassword')}
            autoComplete="new-password"
          />
        </Field>
        <Button type="submit" loading={submitting} icon={UserPlus} className="btn-block">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
