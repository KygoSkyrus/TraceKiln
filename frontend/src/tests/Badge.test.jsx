import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Badge from '../components/common/Badge';

describe('Badge', () => {
  it('renders a readable label for enum values', () => {
    render(<Badge value="in_progress" />);
    expect(screen.getByText('In Progress')).toBeInTheDocument();
  });

  it('falls back to the neutral style for unknown values', () => {
    const { container } = render(<Badge value="mystery" />);
    expect(container.querySelector('.badge-neutral')).toBeTruthy();
  });

  it('shows an em dash when no value is supplied', () => {
    render(<Badge value={undefined} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
