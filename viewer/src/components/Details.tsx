import type { Structure } from '../data/types';
import { useAtlas } from '../store/anatomyStore';
import { SYSTEMS, T } from '../data/i18n';
export function Details({ s }: { s: Structure }) {
  const { lang, isolated, hidden, set, focus, select } = useAtlas();
  const system = SYSTEMS.find((x) => x.id === s.system);
  return (
    <aside className="details" aria-label={s.name}>
      <button className="x" onClick={() => select(null)} aria-label={T.close[lang]}>×</button>
      <h2>{lang === 'hi' ? s.hindi : s.name}</h2>
      <p className="sub">{lang === 'hi' ? s.name : s.hindi} · <i>{s.latin}</i></p>
      <div className="row">
        <button className="chip" aria-pressed={isolated === s.id} onClick={() => focus({ isolated: isolated ? null : s.id })}>
          {isolated ? T.showAll[lang] : T.isolate[lang]}
        </button>
        <button className="chip" onClick={() => { set({ hidden: [...hidden, s.id], isolated: null }); select(null); }}>
          {T.hide[lang]}
        </button>
      </div>
      <dl>
        <dt>{T.system[lang]}</dt><dd>{system ? system[lang] : s.system}</dd>
        <dt>{T.source[lang]}</dt><dd>{s.sourceFiles.length} · {s.source ?? 'BodyParts3D'}</dd>
      </dl>
      {s.note && <p className="note">{s.note}</p>}
      <p className="note">{T.noText[lang]}</p>
    </aside>
  );
}
