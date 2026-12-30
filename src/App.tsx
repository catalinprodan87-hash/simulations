import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { HashRouter, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { HomePage } from './shell/HomePage';
import { AboutScreen } from './ui/About';
import { CompareScreen } from './ui/CompareView';
import { NotFound } from './ui/ComingSoon';
import { ExploreScreen } from './ui/ExploreScreen';
import { RealityCheckScreen } from './ui/RealityCheck';
import { SimEntry } from './ui/SimEntry';
import { StoryScreen } from './ui/StoryScreen';
import { SampleLivesScreen } from './ui/SampleLives';
import { BackToSim } from './ui/BackToSim';
import { Waiting } from './ui/twoLives/Waiting';

const SECTION_TITLES: Record<string, string> = {
  explore: 'Explore',
  compare: 'Compare futures',
  story: 'Story',
  you: 'Your 2040',
  samples: 'Sample lives',
  reality: 'Reality check',
  about: 'How this works',
};
const KNOWN = new Set(Object.keys(SECTION_TITLES));
/** Two lives has screens of its own, and fewer of them. */
const knows = (sim: string, page: string) => (sim === 'two-lives' ? page === 'about' : KNOWN.has(page));

/** "mankind-2040" becomes "Mankind 2040". */
const simName = (id: string) => id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function titleFor(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return 'Simulations';
  if (parts[0] !== 'sim' || parts.length < 2) return 'Page not found – Simulations';
  const sim = simName(parts[1]);
  if (parts.length === 2) return sim;
  if (knows(parts[1], parts[2])) return `${SECTION_TITLES[parts[2]]} – ${sim}`;
  return `Page not found – ${sim}`;
}

/** On a page change (not a query change): set the title, scroll to the top and move focus to the page's h1. */
function RouteEffects() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    document.title = titleFor(pathname);
    if (previous.current === pathname) return; // first load: leave focus and scroll alone
    previous.current = pathname;
    window.scrollTo(0, 0);
    const focusTitle = () => {
      const h1 = document.querySelector('h1');
      if (!h1) return null;
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
      return h1;
    };
    let title = focusTitle();
    // Most screens swap their loading title for the real one when the data arrives. The browser then drops focus on the
    // body, so give it to the new title, unless the reader has moved on meanwhile.
    const swaps = new MutationObserver(() => {
      if (title?.isConnected) return;
      if (document.activeElement === document.body) title = focusTitle();
      else swaps.disconnect();
    });
    swaps.observe(document.body, { childList: true, subtree: true });
    return () => swaps.disconnect();
  }, [pathname]);

  return null;
}

/** The life game is loaded only when someone opens it. React remembers a load that failed for good, so each visit has its own. */
const loadLifeScreen = () => lazy(() => import('./ui/life/LifeScreen').then((m) => ({ default: m.LifeScreen })));

function LifeRoute() {
  const { id = '' } = useParams();
  const [LifeScreen] = useState(loadLifeScreen);
  return (
    <Suspense
      fallback={
        <main className="explore">
          <header className="explore__head">
            <BackToSim id={id} />
            <h1 className="explore__title" tabIndex={-1}>Your 2040</h1>
          </header>
          <p className="explore__status" role="status">Loading…</p>
        </main>
      }
    >
      <LifeScreen />
    </Suspense>
  );
}

const loadTwoLivesScreen = () => lazy(() => import('./ui/twoLives/TwoLives').then((m) => ({ default: m.TwoLives })));

/** One element for every page of the game, so the life being played stays while another page is read. */
function TwoLivesRoute() {
  const [TwoLives] = useState(loadTwoLivesScreen);
  return (
    <Suspense fallback={<Waiting />}>
      <TwoLives />
    </Suspense>
  );
}

/** Another simulation in the address starts its screen afresh: no data, error or open sheet of the last one stays behind. */
function Simulation() {
  const { id } = useParams();
  if (id === 'two-lives') return <NotFound />; // its own routes come first: what arrives here is an address it does not have
  return <Outlet key={id} />;
}

/** Last resort: a screen that throws while rendering shows this instead of a white page. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  /** Another address, by the link below or the browser's Back button, is another try. Any sooner, the same screen would throw again. */
  again = () => this.state.failed && this.setState({ failed: false });

  componentDidMount() {
    window.addEventListener('hashchange', this.again);
  }

  componentWillUnmount() {
    window.removeEventListener('hashchange', this.again);
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="explore">
        <h1 className="explore__title" tabIndex={-1}>
          Something went wrong
        </h1>
        <p className="explore__status explore__status--error" role="alert">
          Something went wrong showing this page. Reload the page, or{' '}
          <a href="#/" onClick={() => /^#?\/?$/.test(window.location.hash) && this.again()}>
            go back to all simulations
          </a>
          .
        </p>
      </main>
    );
  }
}

export function App() {
  return (
    <AppErrorBoundary>
      <HashRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/sim/two-lives" element={<TwoLivesRoute />}>
            <Route index element={null} />
            <Route path="about" element={null} />
          </Route>
          <Route path="/sim/:id" element={<Simulation />}>
            <Route index element={<SimEntry />} />
            <Route path="explore" element={<ExploreScreen />} />
            <Route path="compare" element={<CompareScreen />} />
            <Route path="story/:future" element={<StoryScreen />} />
            <Route path="you" element={<LifeRoute />} />
            <Route path="samples" element={<SampleLivesScreen />} />
            <Route path="reality" element={<RealityCheckScreen />} />
            <Route path="about" element={<AboutScreen />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        <RouteEffects />
      </HashRouter>
    </AppErrorBoundary>
  );
}
