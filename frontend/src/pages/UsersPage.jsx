import { useState } from 'react';
import { ShieldCheck, UserCheck, UserX, Users } from 'lucide-react';
import { usersApi } from '../api/users';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

import PageHeader from '../components/layout/PageHeader';
import SearchInput from '../components/common/SearchInput';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Pagination from '../components/common/Pagination';
import Avatar from '../components/common/Avatar';

import { SkeletonRows } from '../components/common/Loading';
import { ROLES } from '../utils/permissions';
import { formatDate } from '../utils/formatters';
import { getErrorMessage } from '../utils/errors';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const debouncedQ = useDebounce(q, 300);

  const { data, loading, error, refresh } = useApi(
    () =>
      usersApi.list({
        page,
        limit: 20,
        role: role || undefined,
        q: debouncedQ || undefined,
      }),
    [page, role, debouncedQ]
  );

  const users = data?.data || [];

  const changeRole = async (target, nextRole) => {
    if (nextRole === target.role) return;
    setBusyId(target.id);
    try {
      await usersApi.updateRole(target.id, nextRole);
      toast.push(`${target.name} is now ${nextRole}`);
      refresh();
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const toggleStatus = async (target) => {
    setBusyId(target.id);
    try {
      await usersApi.updateStatus(target.id, !target.is_active);
      toast.push(`${target.name} ${target.is_active ? 'deactivated' : 'reactivated'}`);
      refresh();
    } catch (err) {
      toast.push(getErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Users"
        subtitle="Manage global roles and account status. Project membership is managed per project."
        actions={
          <span className="muted-chip">
            <ShieldCheck size={14} /> Admin only
          </span>
        }
      />

      <div className="toolbar toolbar-wrap">
        <SearchInput
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
          placeholder="Search name or email…"
        />
        <select
          className="toolbar-select"
          value={role}
          onChange={(event) => {
            setRole(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          {ROLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? <SkeletonRows rows={6} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && users.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="Adjust the filters to find an account." />
      ) : null}

      {users.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((account) => {
                const isSelf = account.id === currentUser?.id;
                return (
                  <tr key={account.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar name={account.name} size="sm" />
                        <span>{account.name}</span>
                        {isSelf ? <span className="muted-chip">you</span> : null}
                      </div>
                    </td>
                    <td className="text-muted">{account.email}</td>
                    <td>
                      <select
                        className="table-select"
                        value={account.role}
                        onChange={(event) => changeRole(account, event.target.value)}
                        disabled={busyId === account.id || isSelf}
                        aria-label={`Role for ${account.name}`}
                        title={isSelf ? 'You cannot change your own role' : undefined}
                      >
                        {ROLES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Badge value={account.is_active ? 'active' : 'inactive'} dot />
                    </td>
                    <td className="text-muted">{formatDate(account.created_at)}</td>
                    <td className="align-right">
                      <button
                        type="button"
                        className={`btn btn-sm ${account.is_active ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => toggleStatus(account)}
                        disabled={busyId === account.id || isSelf}
                        title={isSelf ? 'You cannot deactivate your own account' : undefined}
                      >
                        {account.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                        {account.is_active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {data?.meta && !loading ? <Pagination meta={data.meta} onPage={setPage} label="users" /> : null}
    </div>
  );
}
