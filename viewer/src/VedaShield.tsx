import { Component, useEffect, useState, type ReactNode } from 'react';
import { AtlasViewport } from './components/AtlasViewport';
import { ChapterStepper, LayerDock, StructureCard } from './components/ExplorationHUD';
import type { ModelMeta } from './components/RealAnatomyMesh';
import { useAnatomyStore, type AnatomicalLayer } from './store/anatomyStore';
import { useAnatomyAR } from './xr/useAnatomyAR';
import './vedashield.css';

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
  const ar = useAnatomyAR();
  const resetAll = useAnatomyStore((state) => state.resetAll);
  const [models, setModels] = useState<ModelMeta[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/models_manifest.json', { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Anatomy assets are unavailable.');
      setModels(await response.json());
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const layers = [...new Set(models?.map(({ layer }) => layer as AnatomicalLayer))];
  const status = ar.tracking
    ? ar.placed ? 'Tap a structure to focus it. Move around the model to change your viewpoint.'
      : 'Aim at a floor, table, or wall. Tap when the placement ring appears.'
    : ar.message;

  return (
    <div ref={ar.overlay} className={ar.tracking ? 'veda-app is-ar' : 'veda-app'}>
      <header className="veda-header" data-xr-ui>
        <strong>VedaShield <span>AI</span></strong>
        <div className="veda-actions">
          {ar.tracking ? (
            <>
              <button disabled={!ar.placed} onClick={ar.resetAnchor}>Reset anchor</button>
              <button onClick={() => void ar.exit()}>Exit AR</button>
            </>
          ) : (
            <>
              <button onClick={resetAll}>Reset view</button>
              <button className="veda-primary" disabled={!ar.supported || !models || ar.starting}
                onClick={() => void ar.enter()}>{ar.starting ? 'Opening AR…' : 'Enter AR'}</button>
            </>
          )}
        </div>
      </header>
      <main className="veda-main">
        <h1>Human Anatomy Explorer</h1>
        {(status || ar.message) && <p className="veda-status" role="status" data-xr-ui>{ar.message || status}</p>}
        <div className="veda-workspace">
          {models && <LayerDock layers={layers} ar={ar} />}
          <section className="veda-viewport" aria-label="Interactive 3D anatomy">
            <ViewportBoundary>
              {models ? <AtlasViewport localLighting ar={ar} models={models} /> : (
                <div className="viewport-message" role="status">
                  {loadError ? (
                    <>
                      <p>The anatomy assets could not load.</p>
                      <button onClick={() => { setLoadError(false); setAttempt(attempt + 1); }}>Retry</button>
                    </>
                  ) : 'Loading anatomy assets…'}
                </div>
              )}
            </ViewportBoundary>
          </section>
          <StructureCard />
          {models && <ChapterStepper models={models} />}
        </div>
        <footer>Educational anatomy atlas · <a href="./anatomy-credits.html">Model credits</a> · <a href="./reference.html">Open reference viewer</a></footer>
      </main>
    </div>
  );
}
