import type { ModelMeta } from './RealAnatomyMesh';
import { useAnatomyStore, type AnatomicalLayer, type MacroSystem } from '../store/anatomyStore';
import type { AnatomyAR } from '../xr/useAnatomyAR';

const chapters: { system: MacroSystem; label: string; hotspot?: string }[] = [
  { system: 'All', label: 'Whole body' },
  { system: 'Nervous', label: 'Brain & nerves', hotspot: 'FJ1781' },
  { system: 'Cardiovascular', label: 'Heart & vessels', hotspot: 'FJ2428' },
  { system: 'Respiratory', label: 'Breathing', hotspot: 'FJ2541' },
  { system: 'Digestive', label: 'Digestion', hotspot: 'FJ2564' },
  { system: 'Urogenital', label: 'Urinary & reproductive', hotspot: 'FJ3145' },
  { system: 'Skeletal', label: 'Skeleton', hotspot: 'FJ3259' },
];

export function ChapterStepper({ models }: { models: ModelMeta[] }) {
  const { macroSystem, setMacroSystem, selectModel, hoverModel } = useAnatomyStore();
  const index = Math.max(0, chapters.findIndex(({ system }) => system === macroSystem));

  function goTo(next: number) {
    const chapter = chapters[next];
    const hotspot = models.find(({ fileId }) => fileId === chapter.hotspot);
    const { activeLayers, toggleLayer } = useAnatomyStore.getState();
    if (hotspot && !activeLayers.has(hotspot.layer as AnatomicalLayer)) {
      toggleLayer(hotspot.layer as AnatomicalLayer);
    }
    hoverModel(null);
    setMacroSystem(chapter.system);
    selectModel(hotspot ?? null);
  }

  return (
    <nav className="veda-stepper" aria-label="Guided anatomy tour" data-xr-ui>
      <button disabled={index === 0} onClick={() => goTo(index - 1)} aria-label="Previous chapter">‹</button>
      <select aria-label="Chapter" value={index} onChange={(event) => goTo(Number(event.target.value))}>
        {chapters.map(({ system, label }, step) => (
          <option key={system} value={step}>{step + 1} / {chapters.length} · {label}</option>
        ))}
      </select>
      <button disabled={index === chapters.length - 1} onClick={() => goTo(index + 1)} aria-label="Next chapter">›</button>
    </nav>
  );
}

export function LayerDock({ layers, ar }: { layers: AnatomicalLayer[]; ar: AnatomyAR }) {
  const { activeLayers, toggleLayer, explodedView, setExplodedView, tissueOpacity, setTissueOpacity,
    skinOpacity, setSkinOpacity } = useAnatomyStore();

  return (
    <details className="veda-dock veda-glass" data-xr-ui>
      <summary>Layers &amp; view</summary>
      <div className="veda-dock-content">
        <button aria-pressed={explodedView} onClick={() => setExplodedView(!explodedView)}>Explode</button>
        <fieldset>
          <legend>Visible layers</legend>
          {layers.map((layer) => (
            <label key={layer}>
              <input type="checkbox" checked={activeLayers.has(layer)} onChange={() => toggleLayer(layer)} />
              {layer}
            </label>
          ))}
        </fieldset>
        <label>
          Tissue opacity <output>{Math.round(tissueOpacity * 100)}%</output>
          <input type="range" min={0.15} max={1} step={0.05} value={tissueOpacity}
            onChange={(event) => setTissueOpacity(event.target.valueAsNumber)} />
        </label>
        {layers.includes('Skin') && (
          <label>
            Skin opacity <output>{Math.round(skinOpacity * 100)}%</output>
            <input type="range" min={0.05} max={1} step={0.05} value={skinOpacity}
              onChange={(event) => setSkinOpacity(event.target.valueAsNumber)} />
          </label>
        )}
        {ar.tracking && (
          <>
            <label>
              Model scale <output>{Math.round(ar.scale * 100)}%</output>
              <input type="range" min={0.15} max={1.2} step={0.05} value={ar.scale}
                onChange={(event) => ar.setScale(event.target.valueAsNumber)} />
            </label>
            <div className="veda-actions">
              <button onClick={() => ar.setScale(0.35)}>Tabletop</button>
              <button onClick={() => ar.setScale(1)}>Life-size</button>
            </div>
            <label>
              Rotate model <output>{ar.angle}°</output>
              <input type="range" min={-180} max={180} step={5} value={ar.angle}
                onChange={(event) => ar.setAngle(event.target.valueAsNumber)} />
            </label>
          </>
        )}
      </div>
    </details>
  );
}

export function StructureCard() {
  const { selectedModel: model, selectModel, isolatedModelId, setIsolatedModel } = useAnatomyStore();
  return (
    <aside className="veda-details veda-glass" aria-label="Structure details" data-xr-ui>
      <div aria-live="polite">
        <h2>{model?.name ?? 'Structure details'}</h2>
        {model ? (
          <>
            <p>{model.latin} · <span lang="hi">{model.hindi}</span></p>
            <dl>
              <dt>System</dt><dd>{model.system}</dd>
              <dt>Region</dt><dd>{model.region}</dd>
              <dt>Anatomy ID</dt><dd>{model.conceptId}</dd>
            </dl>
          </>
        ) : <p>Select an organ or follow the guided tour to see its labels.</p>}
      </div>
      {model && (
        <div className="veda-actions">
          <button aria-pressed={isolatedModelId === model.fileId}
            onClick={() => setIsolatedModel(isolatedModelId === model.fileId ? null : model.fileId)}>
            {isolatedModelId === model.fileId ? 'Show surrounding anatomy' : 'Isolate structure'}
          </button>
          <button onClick={() => { setIsolatedModel(null); selectModel(null); }}>Clear focus</button>
        </div>
      )}
    </aside>
  );
}
