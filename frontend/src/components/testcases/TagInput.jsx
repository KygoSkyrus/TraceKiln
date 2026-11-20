import { useCallback, useState } from 'react';
import { X } from 'lucide-react';

export default function TagInput({ value = [], onChange, max = 20, placeholder = 'Add a tag and press Enter' }) {
  const [draft, setDraft] = useState('');

  const addTag = useCallback(
    (raw) => {
      const tag = raw.trim().replace(/,/g, '').slice(0, 30);
      if (!tag) return;
      if (value.length >= max) return;
      if (value.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
        setDraft('');
        return;
      }
      onChange([...value, tag]);
      setDraft('');
    },
    [max, onChange, value]
  );

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(draft);
    } else if (event.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="tag-input">
      {value.map((tag) => (
        <span className="tag" key={tag}>
          {tag}
          <button
            type="button"
            onClick={() => onChange(value.filter((item) => item !== tag))}
            aria-label={`Remove tag ${tag}`}
          >
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => addTag(draft)}
        placeholder={value.length >= max ? `Maximum ${max} tags reached` : placeholder}
        disabled={value.length >= max}
      />
      <span className="tag-count">
        {value.length}/{max}
      </span>
    </div>
  );
}
