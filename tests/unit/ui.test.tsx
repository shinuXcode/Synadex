import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  Dialog,
  StateEmpty,
  StateError,
  StateLoading,
  StateOffline,
  StateSuccess,
  Switch
} from '@synadex/ui';

describe('@synadex/ui states & primitives', () => {
  it('renders all 5 mandatory UI states', () => {
    const onRetry = vi.fn();
    render(
      <>
        <StateLoading label="Loading records" />
        <StateEmpty title="No items" description="Add something" />
        <StateError title="Oops" detail="Disk full" onRetry={onRetry} />
        <StateOffline label="Offline now" />
        <StateSuccess message="Saved!" />
      </>
    );
    expect(screen.getByText('Loading records')).toBeInTheDocument();
    expect(screen.getByText('No items')).toBeInTheDocument();
    expect(screen.getByText('Disk full')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByText('Offline now')).toBeInTheDocument();
    expect(screen.getByText('Saved!')).toBeInTheDocument();
  });

  it('toggles accessible Switch state', () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} label="High contrast" />);
    const sw = screen.getByRole('switch', { name: 'High contrast' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('closes Dialog on Escape key', () => {
    const onClose = vi.fn();
    render(
      <Dialog open title="Test Modal" onClose={onClose}>
        <p>Inside</p>
      </Dialog>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });
});
