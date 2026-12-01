import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { FeaturedTools } from '../components/FeaturedTools';
import { useDocumentMeta } from '../lib/useDocumentMeta';
import { APP_NAME } from '../config';
import {
  Search,
  ArrowRight,
  X,
  ExternalLink,
  ChevronRight,
  Compass,
  Activity,
  ListChecks,
  Files,
  Calculator,
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '../components/shadcn/card';
import { Button } from '../components/shadcn/button';
import { Input } from '../components/shadcn/input';
import { Badge } from '../components/shadcn/badge';
import { useShell } from '../state/shell';
import { searchEntries, type SearchEntry } from '../lib/siteSearch';
import { GROUP_COLORS, GROUPS, TOOLS } from './registry';

const HOME_SEARCH_KEY = 'pcbplanner:home-search';
const HOME_TASKS = [
  { title: 'Browse calculators', to: '/tools', description: 'Find tools for signals, power, heat and components.', icon: Calculator, group: 'Electronics' },
  { title: 'Check requirements', to: '/requirements', description: 'Compare results and uncertainty against your limits.', icon: ListChecks, group: 'Utilities' },
  { title: 'Calculate impedance', to: '/impedance', description: 'Solve trace impedance from your geometry and material properties.', icon: Activity, group: 'Signal integrity' },
  { title: 'Compare Gerbers', to: '/gerber-viewer', description: 'Inspect layers and highlight changes between two revisions.', icon: Files, group: 'Utilities' },
] as const;
const TOOL_ENTRIES: SearchEntry[] = TOOLS.map(tool => ({ path: tool.path, title: tool.title, description: tool.summary, kind: 'Tool', group: tool.group, keywords: tool.nav }));

function Heading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <CardHeader className="section-heading">
      <h2>{children}</h2>
      {action}
    </CardHeader>
  );
}
export default function Home() {
  useDocumentMeta(
    'PCB and Electronics Calculators',
    'Browser-based calculators for PCB and electronics engineers. Calculate impedance, trace width, power and temperature, check your limits and compare Gerbers.',
  );
  const { statusEl, openGuidance } = useShell();
  const [query, setQuery] = useState(() => {
    try {
      return sessionStorage.getItem(HOME_SEARCH_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      if (query) sessionStorage.setItem(HOME_SEARCH_KEY, query);
      else sessionStorage.removeItem(HOME_SEARCH_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [query]);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey)
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.closest('[role="dialog"]') ||
          target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      )
        return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);
  const hasQuery = !!query.trim();
  const toolMatches = searchEntries(TOOL_ENTRIES, query).map(entry => TOOLS.find(tool => tool.path === entry.path)!);

  return (
    <>
      <div className="home-content">
        <Card className="welcome-card">
          <Heading
            action={
              <Badge variant="outline" className="quiet-badge">
                Overview
              </Badge>
            }
          >
            Home
          </Heading>
          <CardContent className="welcome-content">
            <div className="home-start-header">
              <div>
                <h1>
                  {APP_NAME}
                  <span className="title-dot">.</span>
                </h1>
                <p className="intro">Engineering calculators for PCB and electronics design. Check your requirements and compare Gerber revisions in your browser.</p>
              </div>
              <div className="home-find">
                <div className="search-label">
                  <label htmlFor="home-search">Find a tool</label>
                  <span>Press <kbd>/</kbd> to search</span>
                </div>
                <div className="search-box">
                  <Search size={18} />
                  <Input
                    id="home-search"
                    ref={searchRef}
                    type="search"
                    autoComplete="off"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setQuery('');
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="Try trace width…"
                    aria-controls={hasQuery ? 'search-results' : undefined}
                  />
                  {query && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="clear-search"
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery('');
                        searchRef.current?.focus();
                      }}
                    >
                      <X size={14} />
                    </Button>
                  )}
                </div>
                <div className="home-guidance-invitation">
                  <span>Not sure where to start?</span>
                  <Button type="button" variant="link" size="sm" onClick={openGuidance}>
                    <Compass size={15} aria-hidden="true" />Help me choose<ArrowRight size={13} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
            {!hasQuery && <>
              <nav className="home-task-grid" aria-label="Find an engineering tool">
                {HOME_TASKS.map(task => <Link className="home-task" to={task.to} key={task.to}>
                  <task.icon size={22} aria-hidden="true" style={{ color: GROUP_COLORS[task.group] }} />
                  <h3>{task.title}</h3>
                  <p>{task.description}</p>
                  <span className="home-task-action">Get started <ArrowRight size={14} aria-hidden="true" /></span>
                </Link>)}
              </nav>
            </>}
          </CardContent>
        </Card>
        {hasQuery ? (
          <Card id="search-results">
            <Heading
              action={
                <span className="section-meta" role="status" aria-live="polite">
                  {toolMatches.length} {toolMatches.length === 1 ? 'tool' : 'tools'}
                </span>
              }
            >
              Search results
            </Heading>
            {!toolMatches.length && (
              <div className="empty-state">
                <Search size={28} />
                <h3>No matching tools</h3>
                <p>
                  Try a broader term, or{' '}
                  <Link to="/tools">browse all tools</Link>.
                </p>
                <Button variant="outline" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              </div>
            )}
            {toolMatches.length > 0 && (
              <>
                <h3 className="result-heading">Tools</h3>
                <div className="result-grid">
                  {toolMatches.map((t) => (
                    <Link className="result-item" to={t.path} key={t.path}>
                      <div className="result-title">
                        <CategoryIcon
                          group={t.group}
                          color={GROUP_COLORS[t.group]}
                        />
                        <h4>{t.nav}</h4>
                        <ArrowRight size={14} />
                      </div>
                      <span className="result-type">{t.group}</span>
                      <p>{t.summary}</p>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </Card>
        ) : (
          <>
            <FeaturedTools />
            <section
              className="categories-section"
              aria-labelledby="categories-heading"
            >
              <div className="outside-heading">
                <h2 id="categories-heading">Browse by category</h2>
              </div>
              <div className="category-grid">
                {GROUPS.map((group) => {
                  const entries = TOOLS.filter((t) => t.group === group);
                  return (
                    <Card className="category-card" key={group}>
                      <Link
                        className="category-link"
                        to={'/tools?group=' + encodeURIComponent(group)}
                      >
                        <div className="category-icon">
                          <CategoryIcon
                            group={group}
                            color={GROUP_COLORS[group]}
                            size={21}
                          />
                        </div>
                        <div className="category-text">
                          <h3>{group}</h3>
                          <p>
                            {entries
                              .slice(0, 3)
                              .map((t) => t.nav)
                              .join(' / ')}
                          </p>
                        </div>
                        <Badge variant="outline" className="category-count">
                          {entries.length}
                        </Badge>
                        <ChevronRight size={13} />
                      </Link>
                    </Card>
                  );
                })}
              </div>
            </section>
          </>
        )}
        <div className="content-footer">
          <span>PCB Planner · Engineering tools, in your browser.</span>
          <Link to="/about">
            About <ExternalLink size={11} />
          </Link>
        </div>
      </div>
      {statusEl && createPortal(<span>Home</span>, statusEl)}
    </>
  );
}
