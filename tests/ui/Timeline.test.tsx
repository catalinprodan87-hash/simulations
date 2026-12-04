import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Timeline } from '../../src/ui/Timeline';
import { YEAR_MS, initialTimeline } from '../../src/sim/timeline';
import { makeData } from './makeData';

const data = makeData();

describe('Timeline controls', () => {
  it('shows each future with its likelihood and "speculative", and reveals the reasoning on tap', async () => {
    render(<Timeline data={data} state={initialTimeline()} dispatch={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Boom title.*40% likely.*speculative/ })).toBeInTheDocument();
    expect(screen.getAllByText('speculative')).toHaveLength(3);
    expect(screen.queryByText('Plain-English reasoning for odds')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Why this likelihood/ }));
    expect(screen.getByText('Boom title: Plain-English reasoning for odds')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: /Why this likelihood/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).toHaveTextContent('Boom title');
  });

  it('dispatches future, level, speed and year changes', async () => {
    const dispatch = vi.fn();
    render(<Timeline data={data} state={initialTimeline()} dispatch={dispatch} />);
    await userEvent.click(screen.getByRole('button', { name: /Managed title/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Romania' }));
    await userEvent.click(screen.getByRole('button', { name: '2x' }));
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2033' } });
    expect(dispatch.mock.calls.map((c) => c[0])).toEqual([
      { type: 'setFuture', future: 'managed' },
      { type: 'setLevel', level: 'romania' },
      { type: 'setSpeed', speed: 2 },
      { type: 'setYear', year: 2033 },
    ]);
  });

  it('ticks every YEAR_MS / speed only while playing, and stops on unmount', () => {
    vi.useFakeTimers();
    try {
      const dispatch = vi.fn();
      const playing = { ...initialTimeline(), playing: true, speed: 2 as const };
      const { rerender, unmount } = render(<Timeline data={data} state={playing} dispatch={dispatch} />);
      act(() => void vi.advanceTimersByTime(YEAR_MS / 2 - 1));
      expect(dispatch).not.toHaveBeenCalled();
      act(() => void vi.advanceTimersByTime(1));
      expect(dispatch).toHaveBeenCalledWith({ type: 'tick' });
      dispatch.mockClear();
      rerender(<Timeline data={data} state={{ ...playing, playing: false }} dispatch={dispatch} />);
      act(() => void vi.advanceTimersByTime(YEAR_MS * 3));
      expect(dispatch).not.toHaveBeenCalled();
      rerender(<Timeline data={data} state={playing} dispatch={dispatch} />);
      unmount();
      act(() => void vi.advanceTimersByTime(YEAR_MS * 3));
      expect(dispatch).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('pauses when the user scrubs to 2040 while playing', () => {
    const dispatch = vi.fn();
    render(<Timeline data={data} state={{ ...initialTimeline(), playing: true }} dispatch={dispatch} />);
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2040' } });
    expect(dispatch.mock.calls.map((c) => c[0])).toEqual([{ type: 'setYear', year: 2040 }, { type: 'pause' }]);
  });

  it('switches the tick period when the speed changes while playing, with one interval', () => {
    vi.useFakeTimers();
    try {
      const dispatch = vi.fn();
      const playing = { ...initialTimeline(), playing: true, speed: 1 as const };
      const { rerender } = render(<Timeline data={data} state={playing} dispatch={dispatch} />);
      expect(vi.getTimerCount()).toBe(1);
      act(() => void vi.advanceTimersByTime(YEAR_MS - 1));
      expect(dispatch).not.toHaveBeenCalled();
      rerender(<Timeline data={data} state={{ ...playing, speed: 2 }} dispatch={dispatch} />);
      expect(vi.getTimerCount()).toBe(1);
      act(() => void vi.advanceTimersByTime(YEAR_MS / 2));
      expect(dispatch).toHaveBeenCalledTimes(1);
      act(() => void vi.advanceTimersByTime(YEAR_MS / 2));
      expect(dispatch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
