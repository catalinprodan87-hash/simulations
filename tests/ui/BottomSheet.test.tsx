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
    expect(handle).toHaveAccessibleName('Show more'); // half: the next tap shows more

    await userEvent.click(handle);
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'full');
    expect(handle).toHaveAccessibleName('Show less'); // full: the next tap folds it
    await userEvent.click(handle);
    expect(screen.getByTestId('bottom-sheet')).toHaveAttribute('data-snap', 'peek');
    expect(handle).toHaveAttribute('aria-expanded', 'false');
  });

  it('tells its screen when it covers it, and when it no longer does', async () => {
    const onCover = vi.fn();
    render(<BottomSheet bar={<p>The bar</p>} onCover={onCover}><p>The content</p></BottomSheet>);
    const handle = screen.getByRole('button', { name: 'Show more' });
    expect(onCover).toHaveBeenLastCalledWith(false); // also what a new sheet says after the desktop layout
    await userEvent.click(handle);
    expect(onCover).toHaveBeenLastCalledWith(false); // half
    await userEvent.click(handle);
    expect(onCover).toHaveBeenLastCalledWith(true); // full
    await userEvent.click(handle);
    expect(onCover).toHaveBeenLastCalledWith(false); // peek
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

  const grab = (handle: HTMLElement) => {
    handle.setPointerCapture = () => {};
    handle.releasePointerCapture = () => {};
  };
  const snapOf = () => screen.getByTestId('bottom-sheet').getAttribute('data-snap');

  it('a drag shorter than 10 px is a tap, not a drag', () => {
    const handle = setup('peek');
    grab(handle);
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 693 });
    expect(screen.getByTestId('bottom-sheet').style.getPropertyValue('--bsheet-h')).toBe('144px');
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 693 });
    fireEvent.click(handle);
    expect(snapOf()).toBe('half');
  });

  it('ignores the click that follows a drag, but not a later tap', () => {
    const handle = setup('peek');
    grab(handle);
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 500 });
    const after = snapOf();
    fireEvent.click(handle); // the click a browser fires after the drag
    expect(snapOf()).toBe(after);
    // A new press clears the guard at once, so the next tap works.
    fireEvent.pointerDown(handle, { pointerId: 2, clientY: 500, button: 0 });
    fireEvent.pointerUp(handle, { pointerId: 2, clientY: 500 });
    fireEvent.click(handle);
    expect(snapOf()).not.toBe(after);
  });

  it('keeps the body visible (not inert) while dragging up from peek', () => {
    const handle = setup('peek');
    grab(handle);
    expect(screen.getByTestId('bottom-sheet-body')).toHaveAttribute('inert');
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 600 });
    expect(screen.getByTestId('bottom-sheet')).toHaveClass('bsheet--dragging');
    expect(screen.getByTestId('bottom-sheet-body')).not.toHaveAttribute('inert');
  });

  it('ends the drag when the pointer capture is lost, snapping back', () => {
    const handle = setup('peek');
    grab(handle);
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 500 });
    fireEvent.lostPointerCapture(handle, { pointerId: 1 });
    expect(screen.getByTestId('bottom-sheet')).not.toHaveClass('bsheet--dragging');
    expect(snapOf()).toBe('peek');
  });

  it('ignores a mouse move with no button held', () => {
    const handle = setup('peek');
    grab(handle);
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 700, button: 0, pointerType: 'mouse', buttons: 1 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 500, pointerType: 'mouse', buttons: 0 });
    expect(screen.getByTestId('bottom-sheet')).not.toHaveClass('bsheet--dragging');
    expect(snapOf()).toBe('peek');
  });
});
