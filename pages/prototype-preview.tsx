import { Button } from "../shared/ui/button";
import { Input } from "../shared/ui/input";
import { Textarea } from "../shared/ui/textarea";
import { Card } from "../shared/ui/card";
import { Badge } from "../shared/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "../shared/ui/dialog";
import { NativeSelect, NativeSelectOption } from "../shared/ui/native-select";
import { Label } from "../shared/ui/label";
import { Table, TableBody, TableHeader, TableHead, TableRow, TableCell } from "../shared/ui/table";
import { SignInContent } from "../features/live-account/ui/sign-in-content";
import Head from "next/head";
import { createElement, Fragment, useEffect, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";

type Song = { id: number; n: string; a: string };
type Library = {
  recent: Song[]; newest: Song[]; popular: Song[]; artists: string[];
  cover(song: Song): string; avatar(name: string): string; popularSort(): void;
};

declare global {
  interface Window {
    changePrototypeDialog(view: { title: string; html: string; width: number } | null): void;
    paintPrototypeFragment(container: HTMLElement, markup: string): void;
    paintPrototype(markup: string): void;
    libraryView: Library;
    resizeMusic(delta: number): void;
    printDialog(pdf: boolean): void;
    openAuth(kind: string): void;
    openReview(): void;
    closeModal(): void;
  }
}

function HomeSection({ title, href, link, onClick, children }: {
  title: string; href: string; link: string; onClick?: () => void; children: ReactNode;
}) {
  return <section className="section"><div className="heading"><h2>{title}</h2>
    <a href={href} onClick={onClick}>{link}</a></div>{children}</section>;
}

function Songs({ songs, library, rows = false }: { songs: Song[]; library: Library; rows?: boolean }) {
  return songs.map(song => <a key={song.id} className={rows ? "songrow" : "tile"} href={"#/song/" + song.id}>
    {renderMarkup(library.cover(song))}
    {rows ? <span className="meta"><span className="song-title">{song.n}</span><small>{song.a}</small></span>
      : <><span className="song-title">{song.n}</span><small>{song.a}</small></>}
  </a>);
}

function LibraryHome({ library }: { library: Library }) {
  const half = Math.ceil(library.popular.length / 2);
  return <>
    {library.recent.length > 0 && <HomeSection title="Недавно просмотренные" href="#/account/history" link="Вся история →">
      <div className="grid four home-songs"><Songs songs={library.recent} library={library} /></div></HomeSection>}
    <HomeSection title="Новые песни" href="#/musics" link="Все песни →">
      <div className="grid eight home-songs"><Songs songs={library.newest} library={library} /></div></HomeSection>
    <HomeSection title="Популярные песни" href="#/musics" link="Все песни →" onClick={library.popularSort}>
      <div className="cols">{[library.popular.slice(0, half), library.popular.slice(half)].map((songs, index) =>
        <div key={index}><Songs songs={songs} library={library} rows /></div>)}</div></HomeSection>
    <HomeSection title="Популярные исполнители" href="#/artists" link="Все исполнители →">
      <div className="grid eight">{library.artists.map((name, index) =>
        <a key={name} className="artist-card" href={"#/artist/" + index}>{renderMarkup(library.avatar(name))}<span>{name}</span></a>)}</div>
    </HomeSection>
  </>;
}

// Retain the reference controls and SVG attributes while individual screens move to JSX.
function renderNode(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof Element)) return null;
  if (node.localName === "lc-library") return <LibraryHome key={key} library={window.libraryView} />;
  if (node.localName === "lc-increase-font") {
    return <Button key={key} type="button" variant="outline" size="sm" aria-label="Увеличить шрифт" onClick={() => window.resizeMusic(2)}>A+</Button>;
  }
  if (node.localName === "lc-print-song") {
    return <Button key={key} type="button" variant="default" size="sm" onClick={() => window.printDialog(false)}>Печать</Button>;
  }
  const props = {
    key,
    className: node.getAttribute("class") ?? undefined,
    ref: (element: Element | null) => {
      if (!element) return;
      for (const attr of node.attributes) {
        if (attr.name !== "class") element.setAttribute(attr.name, attr.value);
      }
      if (node instanceof HTMLSelectElement && element instanceof HTMLSelectElement) element.value = node.value;
    },
  };
  const children = Array.from(node.childNodes, renderNode);
  if (node.localName === "div" && node.classList.contains("panel")) return createElement(Card, props, ...children);
  if (node.localName === "span" && node.classList.contains("badge")) return createElement(Badge, props, ...children);
  if (node.localName === "button") return createElement(Button, props, ...children);
  if (node.localName === "input") return createElement(Input, props);
  if (node.localName === "textarea") return createElement(Textarea, { ...props, defaultValue: node.textContent ?? "" });
  if (node.localName === "select") return createElement(NativeSelect, props, ...children);
  if (node.localName === "option") return createElement(NativeSelectOption, props, ...children);
  if (node.localName === "label") return createElement(Label, props, ...children);
  if (node.localName === "table") return createElement(Table, props, ...children);
  if (node.localName === "thead") return createElement(TableHeader, props, ...children);
  if (node.localName === "tbody") return createElement(TableBody, props, ...children);
  if (node.localName === "th") return createElement(TableHead, props, ...children);
  if (node.localName === "tr") return createElement(TableRow, props, ...children);
  if (node.localName === "td") return createElement(TableCell, props, ...children);
  return createElement(node.localName, props, ...children);
}

function renderMarkup(markup: string) {
  const container = document.createElement("div");
  container.innerHTML = markup;
  return Array.from(container.childNodes, renderNode);
}

export async function getServerSideProps() {
  if (process.env.NODE_ENV !== "development" || process.env.LIVECHORDS_LOCAL_PREVIEW !== "1") return { notFound: true };
  return { props: {} };
}

export default function Prototype() {
  const [screen, setScreen] = useState<{ version: number; nodes: ReactNode }>({ version: 0, nodes: null });
  const [modal, setModal] = useState<{ title: string; width: number; body: ReactNode }>();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const fragments = new Map<HTMLElement, Root>();
    const observer = new MutationObserver(() => {
      for (const [container, root] of fragments) {
        if (!container.isConnected) {
          fragments.delete(container);
          root.unmount();
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.paintPrototypeFragment = (container, markup) => {
      let root = fragments.get(container);
      if (!root) {
        container.replaceChildren();
        root = createRoot(container);
        fragments.set(container, root);
      }
      const target = root;
      flushSync(() => target.render(renderMarkup(markup)));
    };
    window.changePrototypeDialog = view => flushSync(() => {
      if (view) setModal({ title: view.title, width: view.width, body: renderMarkup(view.html) });
      setOpen(Boolean(view));
    });
    window.paintPrototype = markup => {
      const nodes = renderMarkup(markup);
      flushSync(() => setScreen(previous => ({ version: previous.version + 1, nodes })));
    };
    if (!document.getElementById("prototype-interactions")) {
      const script = document.createElement("script");
      script.id = "prototype-interactions";
      script.src = "/prototype-assets/interactions.js";
      document.body.appendChild(script);
    }
    return () => observer.disconnect();
  }, []);
  return <>
    <Head><title>LiveChords · Интерактивный прототип v2</title><link rel="stylesheet" href="/prototype-assets/prototype.css" /></Head>
    <a className="skip" href="#content">Перейти к содержимому</a>
    <div id="app"><Fragment key={screen.version}>{screen.nodes}</Fragment></div>
    <Button id="review-access" className="review-access" onClick={() => window.openReview()}>Стенд · все экраны</Button>
    <Dialog open={open} onOpenChange={value => { if (!value) window.closeModal(); }}>
      {modal?.title === "Войти в Live Account" ? <SignInContent onRecover={() => window.openAuth("forgot")} onRegister={() => window.openAuth("register")} /> : <DialogContent id="modal" aria-describedby={undefined} style={{ width: modal?.width, maxWidth: "calc(100vw - 2rem)", maxHeight: "90dvh", overflow: "auto" }}>
        <DialogTitle>{modal?.title}</DialogTitle><div id="modal-body">{modal?.body}</div>
      </DialogContent>}
    </Dialog>
    <div id="toasts" role="status" aria-live="polite" />
  </>;
}
