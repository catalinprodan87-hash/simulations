import { HashRouter, Link, Route, Routes, useParams } from 'react-router-dom';
import { HomePage } from './shell/HomePage';
import { ExploreScreen } from './ui/ExploreScreen';

function SimulationPlaceholder() {
  const { id } = useParams();
  return (
    <main style={{ padding: '48px 16px', maxWidth: '40rem', margin: '0 auto' }}>
      <h1>{id}</h1>
      <p>This simulation is being built.</p>
      <Link to="/">Back to all simulations</Link>
    </main>
  );
}

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sim/:id/explore" element={<ExploreScreen />} />
        <Route path="/sim/:id/*" element={<SimulationPlaceholder />} />
      </Routes>
    </HashRouter>
  );
}
