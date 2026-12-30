import { render } from '@testing-library/react';
import { peopleAround, Scenes } from '../../../src/ui/twoLives/Scenes';

describe('the two scenes', () => {
  it('belonging fills them with people', () => {
    expect([20, 50, 80].map(peopleAround)).toEqual([0, 4, 7]);
  });

  it('the same belonging draws the same number of people in both, beside you', () => {
    const { container } = render(<Scenes age={33} belonging={{ village: 60, bucharest: 60 }} />);
    const people = [...container.querySelectorAll('svg')].map((s) => s.querySelectorAll('[data-person]').length);
    expect(people).toEqual([peopleAround(60) + 1, peopleAround(60) + 1]);
  });

  it('is a picture only: nothing of it is read aloud', () => {
    const { container } = render(<Scenes age={0} belonging={{ village: 50, bucharest: 50 }} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
