import type { SongDocument, SongLine } from "./song-document";

const segmenter = new Intl.Segmenter("ru", { granularity: "grapheme" });

function MusicLine({ line }: { line: SongLine }) {
  const graphemes = Array.from(segmenter.segment(line.text), ({ segment }) => segment);
  const segments: { position: number; text: string; symbols: string[] }[] = [
    { position: 0, text: "", symbols: [] },
  ];
  for (const { position, symbol } of line.chords) {
    let current = segments[segments.length - 1];
    if (position !== current.position) {
      current.text = graphemes.slice(current.position, position).join("");
      current = { position, text: "", symbols: [] };
      segments.push(current);
    }
    current.symbols.push(symbol);
  }
  const last = segments[segments.length - 1];
  last.text = graphemes.slice(last.position).join("");

  return (
    <div className="music-line">
      {segments.map(({ position, text, symbols }) => (
        <span className="music-segment" key={position}>
          <span className="chords">{symbols.map((symbol, index) => <span key={index}>{symbol}</span>)}</span>
          <span className="music-text">{text}</span>
        </span>
      ))}
    </div>
  );
}

export function SongSheet({ document }: { document: SongDocument }) {
  const sections = new Map(document.sections.map((section) => [section.id, section]));
  const appearances = document.performanceOrder.flatMap((appearance) => {
    const section = sections.get(appearance.sectionId);
    return section ? [{ ...appearance, section }] : [];
  });

  return (
    <section className="sheet" aria-labelledby="sheet-title">
      <h2 id="sheet-title">Текст и аккорды</h2>
      <nav className="structure" aria-label="Порядок исполнения">
        {appearances.map(({ id, section }) => <a key={id} href={`#part-${id}`}>{section.label}</a>)}
      </nav>
      <div className="parts">
        {appearances.map(({ id, section }) => (
          <section className="panel part" key={id} id={`part-${id}`}>
            <h3>{section.label}</h3>
            {section.lines.map((line) => <MusicLine key={line.id} line={line} />)}
          </section>
        ))}
      </div>
    </section>
  );
}
