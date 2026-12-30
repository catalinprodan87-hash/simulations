import { Link } from 'react-router-dom';

export function HowItWorks() {
  return (
    <main className="explore">
      <Link to="/sim/two-lives" className="explore__back">Back to your two lives</Link>
      <h1 className="explore__title" tabIndex={-1}>How this works</h1>
    </main>
  );
}
