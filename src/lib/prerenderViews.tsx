// Build-time rendering of routed content pages to static HTML (used by scripts/prerender.mjs).
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import About from '../pages/About';
import Privacy from '../pages/Privacy';
import Terms from '../pages/Terms';
import NotFound from '../pages/NotFound';
import Schematic from '../pages/Schematic';
import Home from '../tools/Home';
import ToolsIndex from '../tools/ToolsIndex';

const PAGES: Record<string, () => React.JSX.Element> = {
  '/': Home,
  '/tools': ToolsIndex,
  '/schematic': Schematic,
  '/about': About,
  '/privacy': Privacy,
  '/terms': Terms,
  '/404': NotFound,
};

// every tool module, so its exported Method (formulas, explanation, references) can be rendered
const TOOL_MODULES = import.meta.glob<{ Method?: () => React.JSX.Element }>('../tools/*.tsx', { eager: true });

/** Static HTML of a tool's method section, or '' when the tool has none. `file` is the module name, e.g. 'Impedance'. */
export function renderToolMethod(file: string): string {
  const Method = TOOL_MODULES[`../tools/${file}.tsx`]?.Method;
  if (!Method) return '';
  return renderToString(
    <MemoryRouter>
      <Method />
    </MemoryRouter>,
  );
}

/** Static HTML for a routed information or catalogue page. */
export function renderPage(path: string): string {
  const Page = PAGES[path];
  if (!Page) throw new Error(`No page component for ${path}`);
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <Page />
    </MemoryRouter>,
  );
}
