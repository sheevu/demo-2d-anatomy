import { Component, type ReactNode } from 'react';
import { AtlasViewport } from './components/AtlasViewport';
import { useAnatomyStore, type MacroSystem } from './store/anatomyStore';
import './vedashield.css';

const systems: { value: MacroSystem; label: string }[] = [
  { value: 'All', label: 'Whole body' },
  { value: 'Nervous', label: 'Brain & nerves' },
  { value: 'Cardiovascular', label: 'Heart & vessels' },
  { value: 'Respiratory', label: 'Breathing' },
  { value: 'Digestive', label: 'Digestion' },
  { value: 'Urogenital', label: 'Urinary & reproductive' },
  { value: 'Skeletal', label: 'Skeleton' },
];

class ViewportBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed
      ? <p className="viewport-message" role="status">The 3D view could not load. Reload the page with WebGL enabled.</p>
      : this.props.children;
  }
}

export default function VedaShield() {
  const { macroSystem, setMacroSystem, selectedModel, selectModel, isolatedModelId, setIsolatedModel, resetAll } =
    useAnatomyStore();

  return (
    <div className="veda-app">
      <header className="veda-header">
        <strong>VedaShield <span>AI</span></strong>
        <button onClick={resetAll}>Reset view</button>
      </header>
      <main className="veda-main">
        <h1>Human Anatomy Explorer</h1>
        <p>Choose a body system, then select a structure in the 3D view.</p>
        <nav className="veda-systems" aria-label="Body systems">
          {systems.map(({ value, label }) => (
            <button key={value} aria-pressed={macroSystem === value} onClick={() => {
              selectModel(null);
              setMacroSystem(value);
            }}>
              {label}
            </button>
          ))}
        </nav>
        <div className="veda-workspace">
          <section className="veda-viewport" aria-label="Interactive 3D anatomy">
            <ViewportBoundary>
              <AtlasViewport localLighting />
            </ViewportBoundary>
          </section>
          <aside className="veda-details" aria-live="polite">
            <h2>{selectedModel?.name ?? 'Structure details'}</h2>
            {selectedModel ? (
              <>
                <p>{selectedModel.latin} · <span lang="hi">{selectedModel.hindi}</span></p>
                <dl>
                  <dt>System</dt><dd>{selectedModel.system}</dd>
                  <dt>Region</dt><dd>{selectedModel.region}</dd>
                  <dt>Anatomy ID</dt><dd>{selectedModel.conceptId}</dd>
                </dl>
                <button
                  aria-pressed={isolatedModelId === selectedModel.fileId}
                  onClick={() => setIsolatedModel(isolatedModelId ? null : selectedModel.fileId)}
                >
                  {isolatedModelId ? 'Show surrounding anatomy' : 'Isolate structure'}
                </button>
              </>
            ) : (
              <p>Drag to rotate. Scroll or pinch to zoom. Select a structure to see its anatomical labels.</p>
            )}
          </aside>
        </div>
        <footer>Educational anatomy atlas · BodyParts3D meshes · <a href="./reference.html">Open reference viewer</a></footer>
      </main>
    </div>
  );
}
