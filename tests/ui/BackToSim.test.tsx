import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BackToSim } from '../../src/ui/BackToSim';

const at = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('BackToSim', () => {
  it('says "<title> home" once the title is known', () => {
    at(<BackToSim id="mini" title="Mankind 2040" />);
    expect(screen.getByRole('link', { name: 'Mankind 2040 home' })).toHaveAttribute('href', '/sim/mini');
  });
  it('while loading or on error it says "Simulation home", never plain "Back"', () => {
    at(<BackToSim id="mini" />);
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '/sim/mini');
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull();
  });
});
