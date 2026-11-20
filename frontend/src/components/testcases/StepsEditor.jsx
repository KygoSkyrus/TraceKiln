import { useCallback } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import Button from '../common/Button';

export default function StepsEditor({ steps = [], onChange }) {
  const updateStep = useCallback(
    (index, field, value) => {
      const next = steps.map((step, stepIndex) => (stepIndex === index ? { ...step, [field]: value } : step));
      onChange(next);
    },
    [onChange, steps]
  );

  const addStep = useCallback(() => {
    onChange([...steps, { action: '', expectedResult: '' }]);
  }, [onChange, steps]);

  const removeStep = useCallback(
    (index) => {
      onChange(steps.filter((_, stepIndex) => stepIndex !== index));
    },
    [onChange, steps]
  );

  const moveStep = useCallback(
    (index, direction) => {
      const target = index + direction;
      if (target < 0 || target >= steps.length) return;
      const next = [...steps];
      [next[index], next[target]] = [next[target], next[index]];
      onChange(next);
    },
    [onChange, steps]
  );

  return (
    <div className="steps-editor">
      {steps.length === 0 ? (
        <p className="text-muted">No steps yet. Add the first action a tester should perform.</p>
      ) : null}
      {steps.map((step, index) => (
        <div className="step-editor-row" key={index}>
          <div className="step-index">{index + 1}</div>
          <div className="step-editor-fields">
            <label className="sr-only" htmlFor={`step-action-${index}`}>
              Step {index + 1} action
            </label>
            <textarea
              id={`step-action-${index}`}
              rows={2}
              placeholder="Action — what should the tester do?"
              value={step.action}
              onChange={(event) => updateStep(index, 'action', event.target.value)}
            />
            <label className="sr-only" htmlFor={`step-expected-${index}`}>
              Step {index + 1} expected result
            </label>
            <textarea
              id={`step-expected-${index}`}
              rows={2}
              placeholder="Expected result — what should happen?"
              value={step.expectedResult}
              onChange={(event) => updateStep(index, 'expectedResult', event.target.value)}
            />
          </div>
          <div className="step-editor-actions">
            <button
              type="button"
              className="icon-button"
              onClick={() => moveStep(index, -1)}
              disabled={index === 0}
              aria-label={`Move step ${index + 1} up`}
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => moveStep(index, 1)}
              disabled={index === steps.length - 1}
              aria-label={`Move step ${index + 1} down`}
            >
              <ArrowDown size={15} />
            </button>
            <button
              type="button"
              className="icon-button icon-button-danger"
              onClick={() => removeStep(index)}
              aria-label={`Remove step ${index + 1}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" icon={Plus} onClick={addStep}>
        Add step
      </Button>
    </div>
  );
}
