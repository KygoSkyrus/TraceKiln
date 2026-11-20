import { useRef, useState } from 'react';
import { Download, Paperclip, Upload } from 'lucide-react';
import { executionsApi } from '../../api/executions';
import { useApi } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import Button from '../common/Button';
import { formatBytes, formatDateTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errors';

const ACCEPT = '.png,.jpg,.jpeg,.pdf,.txt,.log,.csv';
const MAX_SIZE = 5 * 1024 * 1024;

export default function AttachmentUploader({ executionId, canUpload, onUploaded }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const { data: attachments, refresh, loading } = useApi(
    () => executionsApi.attachments(executionId),
    [executionId]
  );

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_SIZE) {
      toast.push('Attachments must be 5 MB or smaller', 'warning');
      return;
    }
    setUploading(true);
    try {
      await executionsApi.uploadAttachment(executionId, file);
      toast.push('Attachment uploaded');
      refresh();
      onUploaded?.();
    } catch (error) {
      toast.push(getErrorMessage(error), 'error');
    } finally {
      setUploading(false);
    }
  };

  const download = async (attachment) => {
    try {
      await executionsApi.downloadAttachment(executionId, attachment.id, attachment.original_name);
    } catch (error) {
      toast.push(getErrorMessage(error), 'error');
    }
  };

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Attachments</h2>
          <p className="card-subtitle">PNG, JPG, PDF, TXT, LOG or CSV · max 5 MB.</p>
        </div>
        {canUpload ? (
          <>
            <input ref={inputRef} type="file" accept={ACCEPT} onChange={handleFile} hidden />
            <Button
              variant="secondary"
              size="sm"
              icon={Upload}
              loading={uploading}
              onClick={() => inputRef.current?.click()}
            >
              Upload
            </Button>
          </>
        ) : null}
      </div>

      {loading ? <p className="text-muted">Loading attachments…</p> : null}
      {!loading && attachments?.length === 0 ? <p className="text-muted">No attachments yet.</p> : null}
      <ul className="attachment-list">
        {(attachments || []).map((attachment) => (
          <li key={attachment.id} className="attachment-row">
            <span className="attachment-icon">
              <Paperclip size={15} />
            </span>
            <div className="attachment-copy">
              <span>{attachment.original_name}</span>
              <span className="table-subtext">
                {formatBytes(attachment.size)} · {attachment.uploaded_by_name || 'unknown'} ·{' '}
                {formatDateTime(attachment.created_at)}
              </span>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => download(attachment)}
              aria-label={`Download ${attachment.original_name}`}
            >
              <Download size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
