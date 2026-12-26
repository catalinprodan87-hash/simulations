import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StoryCaption } from '../../src/ui/StoryCaption';

const classes = (el: HTMLElement) => [...el.querySelectorAll('.sentence')].map((s) => s.className);

describe('StoryCaption', () => {
  it('keeps the text as written, one element per sentence', () => {
    const { container } = render(<StoryCaption text="One. Two. Three." />);
    expect(container.textContent).toBe('One. Two. Three.');
    expect([...container.querySelectorAll('.sentence')].map((s) => s.textContent)).toEqual(['One.', 'Two.', 'Three.']);
  });

  it('lights and dims nothing while no sentence is spoken', () => {
    const { container } = render(<StoryCaption text="One. Two. Three." />);
    expect(classes(container)).toEqual(['sentence', 'sentence', 'sentence']);
  });

  it('lights the spoken sentence, marks the earlier ones past and leaves the later ones plain', () => {
    const { container } = render(<StoryCaption text="One. Two. Three." speaking={1} />);
    expect(classes(container)).toEqual(['sentence sentence--past', 'sentence sentence--lit', 'sentence']);
    expect(container.textContent).toBe('One. Two. Three.');
  });

  it('can light the first sentence', () => {
    const { container } = render(<StoryCaption text="One. Two. Three." speaking={0} />);
    expect(classes(container)).toEqual(['sentence sentence--lit', 'sentence', 'sentence']);
  });
});
