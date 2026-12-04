import { HashRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from './shell/HomePage';
import { ComingSoon } from './ui/ComingSoon';
import { ExploreScreen } from './ui/ExploreScreen';
import { SimEntry } from './ui/SimEntry';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sim/:id" element={<SimEntry />} />
        <Route path="/sim/:id/explore" element={<ExploreScreen />} />
        <Route path="/sim/:id/story/:future" element={<ComingSoon kind="story" />} />
        <Route path="/sim/:id/you" element={<ComingSoon kind="you" />} />
        <Route path="/sim/:id/*" element={<SimEntry />} />
      </Routes>
    </HashRouter>
  );
}
