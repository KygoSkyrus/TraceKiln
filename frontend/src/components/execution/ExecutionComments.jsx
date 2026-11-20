import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { executionsApi } from '../../api/executions';
import { useApi } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import Avatar from '../common/Avatar';
import Button from '../common/Button';
import { relativeTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errors';

export default function ExecutionComments({ executionId, canComment }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const { data: comments, loading, refresh } = useApi(
    () => executionsApi.comments(executionId),
    [executionId]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      await executionsApi.addComment(executionId, body.trim());
      setBody('');
      refresh();
    } catch (error) {
      toast.push(getErrorMessage(error), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Comments</h2>
          <p className="card-subtitle">Notes for whoever picks this execution up next.</p>
        </div>
      </div>

      {loading ? <p className="text-muted">Loading comments…</p> : null}
      {!loading && !comments?.length ? (
        <p className="text-muted">No comments yet.</p>
      ) : null}

      <ul className="comment-list">
        {(comments || []).map((comment) => (
          <li key={comment.id} className="comment-row">
            <Avatar name={comment.user_name || '?'} size="sm" />
            <div className="comment-body">
              <div className="comment-meta">
                <strong>{comment.user_name || 'Unknown user'}</strong>
                <span className="text-muted">{relativeTime(comment.created_at)}</span>
              </div>
              <p>{comment.body}</p>
            </div>
          </li>
        ))}
      </ul>

      {canComment ? (
        <form className="comment-form" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="comment-body">
            Add a comment
          </label>
          <textarea
            id="comment-body"
            rows={2}
            value={body}
            maxLength={2000}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Add a comment about this execution…"
          />
          <Button type="submit" icon={Send} loading={sending} disabled={!body.trim()}>
            Comment
          </Button>
        </form>
      ) : (
        <p className="text-muted small inline-note">
          <MessageSquare size={14} /> Your role can read comments but not post them.
        </p>
      )}
    </section>
  );
}
