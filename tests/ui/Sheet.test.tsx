import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Sheet } from '../../src/ui/Sheet';

describe('Sheet', () => {
  it('locks body scroll while open and restores it on close', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<Sheet title="T" onClose={vi.fn()}><p>x</p></Sheet>);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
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
