import { useEffect, useState } from 'react';
import { Scene } from './components/Scene';
import { Details } from './components/Details';
import type { Structure, View } from './data/types';
import { useAtlas } from './store/anatomyStore';
import { REGIONS, SYSTEMS, T } from './data/i18n';

export default function App() {
  const [all, setAll] = useState<Structure[]>([]);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false); // phone: view controls folded away
  const a = useAtlas();
  const { lang } = a;

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}anatomy/manifest.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(setAll)
      .catch(() => setError(true));
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const q = query.trim().toLowerCase();
  const results = q
    ? all.filter((s) => s.system !== 'Skin' && [s.name, s.hindi, s.latin].some((v) => v.toLowerCase().includes(q))).slice(0, 8)
    : [];
  const selected = all.find((s) => s.id === a.selected);
  const pick = (s: Structure) => {
    setQuery('');
    a.focus({ selected: s.id, isolated: null, view: 'front', explode: false, hidden: a.hidden.filter((h) => h !== s.id) });
  };

  return (
    <div className="app">
      <main className="stage">
        {error ? <p className="fallback" role="alert">{T.failed[lang]}</p> : all.length ? <Scene all={all} /> : <p className="fallback">{T.loading[lang]}</p>}
      </main>

      <header className="top">
        <div className="brand"><b>VedaShield AI</b><span>{T.title[lang]}</span></div>
        <div className="search">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={T.search[lang]} aria-label={T.search[lang]}
            onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) pick(results[0]); if (e.key === 'Escape') setQuery(''); }} />
          {results.length > 0 && (
            <ul>{results.map((s) => <li key={s.id}><button onClick={() => pick(s)}>{s.name} · {s.hindi}</button></li>)}</ul>
          )}
        </div>
        <button className="chip" onClick={() => a.set({ lang: lang === 'en' ? 'hi' : 'en' })}>{lang === 'en' ? 'हिन्दी' : 'English'}</button>
        <button className="chip" onClick={() => { setQuery(''); a.reset(); }}>{T.reset[lang]}</button>
      </header>

      <button className="chip tools-toggle" aria-expanded={open} aria-controls="view-tools" onClick={() => setOpen(!open)}>{T.controls[lang]}</button>
      <div id="view-tools" className={`tools ${open ? 'open' : ''}`}>
        <div className="row">
          {(['front', 'back', 'left', 'right', 'top'] as View[]).map((v) => (
            <button key={v} className="chip" aria-pressed={a.view === v} onClick={() => a.focus({ view: v })}>{T[v][lang]}</button>
          ))}
        </div>
        <div className="row">
          <select aria-label="Region" value={a.region} onChange={(e) => a.focus({ region: e.target.value, selected: null, isolated: null })}>
            {REGIONS.map((r) => <option key={r.id} value={r.id}>{r[lang]}</option>)}
          </select>
          <button className="chip" aria-pressed={a.labels} onClick={() => a.set({ labels: !a.labels })}>{T.labels[lang]}</button>
          <button className="chip" aria-pressed={a.explode} onClick={() => a.focus({ explode: !a.explode })}>{T.explode[lang]}</button>
        </div>
        <label className="shell">{T.body[lang]}
          <input type="range" min="0" max="1" step="0.05" value={a.shell} onChange={(e) => a.set({ shell: Number(e.target.value) })} />
        </label>
      </div>

      {selected && <Details s={selected} />}

      <footer className="bottom">
        <nav aria-label={T.system[lang]}>
          {SYSTEMS.map((s) => (
            <button key={s.id} className="pill" aria-pressed={a.system === s.id}
              onClick={() => a.focus({ system: s.id, selected: null, isolated: null, hidden: [] })}>{s[lang]}</button>
          ))}
        </nav>
        <p>{T.safety[lang]} {T.missing[lang]}</p>
        <p className="credit">
          BodyParts3D, © The Database Center for Life Science. Repository notice: CC BY-SA 2.1 Japan; current official terms:{' '}
          <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">CC BY 4.0</a>. Meshes merged and simplified. Lungs, thyroid, spinal cord:{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">Z-Anatomy, CC BY-SA 4.0</a>.
        </p>
      </footer>
    </div>
  );
}
