import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BottomSheet } from '../../src/ui/BottomSheet';

function setup(initial?: 'peek' | 'half' | 'full') {
  render(
    <BottomSheet bar={<p>The bar</p>} initial={initial}>
      <p>The content</p>
    </BottomSheet>,
  );
  return screen.getByRole('button', { name: /Show (more|less)/ });
}

describe('BottomSheet handle', () => {
  it('is a real button that cycles peek, half, full, peek and reports it with aria', async () => {
    const handle = setup('peek');
    expect(handle.tagName).toBe('BUTTON');
    expect(handle).toHaveAttribute('aria-expanded', 'false');
    expect(handle).toHaveAccessibleName('Show more');
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'peek');

    await userEvent.click(handle);
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'half');
    expect(handle).toHaveAttribute('aria-expanded', 'true');
    expect(handle).toHaveAccessibleName('Show less');

    await userEvent.click(handle);
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'full');
    await userEvent.click(handle);
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'peek');
    expect(handle).toHaveAttribute('aria-expanded', 'false');
  });

  it('cycles with the keyboard (Enter)', async () => {
    const handle = setup('peek');
    handle.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'half');
  });

  it('always shows the bar and hides the rest from keyboards and readers at peek', () => {
    setup('peek');
    expect(screen.getByText('The bar')).toBeVisible();
    expect(screen.getByTestId('bottom-sheet-body')).toHaveAttribute('inert');
  });

  it('follows a drag up and snaps to the nearest point on release', () => {
    const handle = setup('peek');
    handle.setPointerCapture = () => {};
    handle.releasePointerCapture = () => {};
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 500 });
    expect(['half', 'full']).toContain(screen.getByTestId('bottom-sheet').getAttribute('data-snap'));
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-snap')).not.toBe('peek');
  });
});
