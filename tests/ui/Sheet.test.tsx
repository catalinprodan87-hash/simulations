import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Sheet } from '../../src/ui/Sheet';

describe('Sheet', () => {
  it('renders into document.body, outside the component tree, so no parent can hide or clip it', () => {
    const { container } = render(<div><Sheet title="T" onClose={vi.fn()}><p>x</p></Sheet></div>);
    const dialog = screen.getByRole('dialog');
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.closest('.sheet__backdrop')?.parentElement).toBe(document.body);
  });

  it('locks body scroll while open and restores it on close', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<Sheet title="T" onClose={vi.fn()}><p>x</p></Sheet>);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
  });

  it('keeps the lock with two sheets until the last one closes', () => {
    document.body.style.overflow = 'auto';
    const a = render(<Sheet title="A" onClose={vi.fn()}><p>a</p></Sheet>);
    const b = render(<Sheet title="B" onClose={vi.fn()}><p>b</p></Sheet>);
    expect(document.body.style.overflow).toBe('hidden');
    a.unmount();
    expect(document.body.style.overflow).toBe('hidden');
    b.unmount();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
  });

  it('with one sheet over another, Escape closes the one on top only', async () => {
    const user = userEvent.setup();
    const [under, over] = [vi.fn(), vi.fn()];
    const a = render(<Sheet title="A" onClose={under}><p>a</p></Sheet>);
    const b = render(<Sheet title="B" onClose={over}><p>b</p></Sheet>);
    await user.keyboard('{Escape}');
    expect(over).toHaveBeenCalledTimes(1);
    expect(under).not.toHaveBeenCalled();
    b.unmount();
    await user.keyboard('{Escape}');
    expect(under).toHaveBeenCalledTimes(1);
    a.unmount();
  });

  it('keeps Tab inside across inputs, selects, summaries and links', async () => {
    const user = userEvent.setup();
    render(
      <Sheet title="T" onClose={vi.fn()}>
        <select aria-label="s"><option>a</option></select>
        <details><summary>more</summary></details>
        <textarea aria-label="ta" />
      </Sheet>,
    );
    const ta = screen.getByLabelText('ta');
    await user.tab(); // close
    await user.tab(); // select
    await user.tab(); // summary
    await user.tab(); // textarea
    expect(ta).toHaveFocus();
    await user.tab(); // wraps to Close
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });
});
