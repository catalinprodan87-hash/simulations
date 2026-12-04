import { HashRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from './shell/HomePage';
import { CompareScreen } from './ui/CompareView';
import { ComingSoon, NotFound } from './ui/ComingSoon';
import { ExploreScreen } from './ui/ExploreScreen';
import { RealityCheckScreen } from './ui/RealityCheck';
import { SimEntry } from './ui/SimEntry';
import { StoryScreen } from './ui/StoryScreen';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sim/:id" element={<SimEntry />} />
        <Route path="/sim/:id/explore" element={<ExploreScreen />} />
        <Route path="/sim/:id/compare" element={<CompareScreen />} />
        <Route path="/sim/:id/story/:future" element={<StoryScreen />} />
        <Route path="/sim/:id/you" element={<ComingSoon kind="you" />} />
        <Route path="/sim/:id/reality" element={<RealityCheckScreen />} />
        <Route path="/sim/:id/*" element={<NotFound />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </HashRouter>
  );
}
