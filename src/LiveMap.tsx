import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LatLng } from './geo';

/* Minimal typing for the parts of Leaflet we use (loaded from a CDN, so there is no npm package). */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Leaf = any;
declare global {
  interface Window {
    L?: Leaf;
  }
}

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';
let loading: Promise<Leaf> | null = null;

/** Loads Leaflet once. Rejects if the CDN cannot be reached so the caller can show its fallback. */
export function loadLeaflet(): Promise<Leaf> {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `${LEAFLET}/leaflet.min.css`;
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = `${LEAFLET}/leaflet.min.js`;
    s.async = true;
    const timer = window.setTimeout(() => reject(new Error('timeout')), 10000);
    s.onload = () => {
      window.clearTimeout(timer);
      window.L ? resolve(window.L) : reject(new Error('missing'));
    };
    s.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('load'));
    };
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

export interface Mark {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label?: string;
}

interface Props {
  center: LatLng;
  zoom?: number;
  marks?: Mark[];
  selId?: string;
  onPick?: (id: string) => void;
  /** The citizen's own position (blue dot). */
  me?: LatLng | null;
  /** Location picker: a draggable pin; tapping the map moves it. */
  pick?: { pos: LatLng | null; onChange: (p: LatLng) => void };
  compact?: boolean;
  /** Shown if the real map cannot load (offline). */
  fallback: ReactNode;
}

/** A real, interactive OpenStreetMap-based map. */
export function LiveMap({ center, zoom = 14, marks = [], selId, onPick, me, pick, compact, fallback }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaf>(null);
  const layer = useRef<Leaf>(null);
  const pinRef = useRef<Leaf>(null);
  const pickCb = useRef(pick?.onChange);
  const pickMode = !!pick;
  const [state, setState] = useState<'loading' | 'ok' | 'fail'>('loading');
  pickCb.current = pick?.onChange;

  useEffect(() => {
    let dead = false;
    loadLeaflet().then(
      (L) => {
        if (dead || !box.current) return;
        const m = L.map(box.current, { center: [center.lat, center.lng], zoom, zoomControl: !compact, attributionControl: true, scrollWheelZoom: !compact });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
        layer.current = L.layerGroup().addTo(m);
        if (pickMode) m.on('click', (e: Leaf) => pickCb.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
        map.current = m;
        setState('ok');
        window.setTimeout(() => m.invalidateSize(), 120);
      },
      () => !dead && setState('fail'),
    );
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
      pinRef.current = null;
    };
    // The map is created once; markers and view are updated by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const L = window.L;
    const m = map.current;
    if (state !== 'ok' || !L || !m) return;
    layer.current.clearLayers();
    for (const k of marks) {
      const on = k.id === selId;
      const c = L.circleMarker([k.lat, k.lng], { radius: compact ? 7 : on ? 13 : 10, color: '#fff', weight: on ? 4 : 2.5, fillColor: k.color, fillOpacity: 1 }).addTo(layer.current);
      if (k.label) c.bindTooltip(k.label);
      if (onPick) c.on('click', () => onPick(k.id));
    }
    if (me) L.circleMarker([me.lat, me.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#0d4f4a', fillOpacity: 1 }).addTo(layer.current);
  }, [state, marks, selId, onPick, me, compact]);

  useEffect(() => {
    const L = window.L;
    const m = map.current;
    if (state !== 'ok' || !L || !m || !pick?.pos) return;
    const ll = [pick.pos.lat, pick.pos.lng];
    if (!pinRef.current) {
      pinRef.current = L.marker(ll, { draggable: true, icon: L.divIcon({ className: 'lm-pin', iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m);
      pinRef.current.on('dragend', () => {
        const p = pinRef.current.getLatLng();
        pickCb.current?.({ lat: p.lat, lng: p.lng });
      });
    } else pinRef.current.setLatLng(ll);
    m.setView(ll, Math.max(m.getZoom(), 15));
  }, [state, pick?.pos?.lat, pick?.pos?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {state !== 'ok' && fallback}
      <div ref={box} className="live-map" style={{ visibility: state === 'ok' ? 'visible' : 'hidden' }} />
    </>
  );
}
