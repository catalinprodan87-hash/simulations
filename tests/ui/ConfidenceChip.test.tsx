import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConfidenceChip } from '../../src/ui/ConfidenceChip';
import { CONFIDENCE_LABELS } from '../../src/ui/labels';

describe('ConfidenceChip', () => {
  it.each(['projection', 'estimate', 'speculative'] as const)('shows exactly the word for %s', (c) => {
    render(<ConfidenceChip confidence={c} />);
    const chip = screen.getByText(CONFIDENCE_LABELS[c], { exact: true });
    expect(chip.textContent).toBe(CONFIDENCE_LABELS[c]);
    expect(chip).toHaveClass('chip', `chip--${c}`);
  });
});
