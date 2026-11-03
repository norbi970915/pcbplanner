import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { GUIDES } from './guides/registry';
import { SettingsProvider } from './state/settings';
import Home from './tools/Home';
import { TOOLS } from './tools/registry';

const GuidesIndex = lazy(() => import('./guides/GuidesIndex'));
const ToolsIndex = lazy(() => import('./tools/ToolsIndex'));
const About = lazy(() => import('./pages/About'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const Schematic = lazy(() => import('./pages/Schematic'));
const NotFound = lazy(() => import('./pages/NotFound'));

/** An address that moved: the new path with the same query and hash (Vercel also redirects it permanently). */
function Moved({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={to + search + hash} replace />;
}

export default function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            {TOOLS.map((t) => (
              <Route key={t.path} path={t.path} element={<t.component />} />
            ))}
            <Route path="/kicad-impedance" element={<Moved to="/kicad-project" />} />
            <Route path="/tools" element={<ToolsIndex />} />
            <Route path="/schematic" element={<Schematic />} />
            <Route path="/guides" element={<GuidesIndex />} />
            <Route path="/about" element={<About />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            {GUIDES.map((g) => (
              <Route key={g.path} path={g.path} element={<g.component />} />
            ))}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
}
