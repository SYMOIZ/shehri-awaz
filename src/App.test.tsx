import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { ShehriStore } from './data/store';
import { bucketOf, type Complaint } from './data/types';
import { distanceM, project, FALLBACK_POS } from './geo';

const NOW = new Date('2026-11-28T09:41:00');

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function setup() {
  const store = new ShehriStore();
  render(<App store={store} now={NOW} />);
  return store;
}

describe('store', () => {
  it('seeds citizen complaints and buckets statuses', () => {
    const s = new ShehriStore().snapshot();
    const mine = s.complaints.filter((c) => c.mine);
    expect(mine.map((c) => c.id)).toEqual(['KHI-2611-03112', 'KHI-2611-02990', 'KHI-2611-04731']);
    expect(mine.map(bucketOf)).toEqual(['resolved', 'progress', 'progress']);
  });

  it('verify(no) reopens and persists across instances', async () => {
    const a = new ShehriStore();
    await a.verify('KHI-2611-03112', false, NOW);
    const c = new ShehriStore().snapshot().complaints.find((x) => x.id === 'KHI-2611-03112') as Complaint;
    expect(c.status).toBe('Reopened');
    expect(bucketOf(c)).toBe('reopened');
    expect(c.ups[0][1][0]).toMatch(/not fixed/);
  });

  it('addSupport counts once per citizen', async () => {
    const s = new ShehriStore();
    const before = s.snapshot().complaints.find((c) => c.id === 'KHI-2611-04791')!.supporters;
    await s.addSupport('KHI-2611-04791');
    await s.addSupport('KHI-2611-04791');
    expect(s.snapshot().complaints.find((c) => c.id === 'KHI-2611-04791')!.supporters).toBe(before + 1);
  });

  it('createComplaint routes by category with a fresh tracking ID', async () => {
    const s = new ShehriStore();
    const c = await s.createComplaint({ catIdx: 2, anon: true, photo: null, lat: 24.92, lng: 67.09, area: 'Block 13-D', now: NOW });
    expect(c.id).toMatch(/^KHI-2611-\d{5}$/);
    expect(c.dept).toBe('Street Lighting Cell');
    expect(c.etaDate).toBe('1 Dec 2026');
    expect(s.snapshot().complaints[0].id).toBe(c.id);
  });
});

describe('geo', () => {
  it('projects the centre onto the "you are here" dot and drops far points', () => {
    expect(project(FALLBACK_POS, FALLBACK_POS)).toEqual({ x: 44, y: 46 });
    expect(project({ lat: 25.5, lng: 67.09 }, FALLBACK_POS)).toBeNull();
    expect(Math.round(distanceM(FALLBACK_POS, { lat: 24.9215, lng: 67.1022 }))).toBe(1008);
  });
});

describe('citizen dashboard', () => {
  it('shows stats, the verify banner and my complaints', () => {
    setup();
    expect(screen.getByText('Welcome back, Ayesha')).toBeTruthy();
    expect(screen.getByText('One fix needs your confirmation')).toBeTruthy();
    expect(screen.getByText('Overflowing garbage bins')).toBeTruthy();
  });

  it('confirming a fix closes the complaint and clears the banner', async () => {
    setup();
    fireEvent.click(screen.getByText('Review'));
    fireEvent.click(screen.getByText('Yes, it is fixed'));
    expect(await screen.findByText('Thank you. Complaint closed.')).toBeTruthy();
    fireEvent.click(screen.getByText('Home'));
    expect(screen.queryByText('One fix needs your confirmation')).toBeNull();
  });

  it('filters complaints from a stat tile', () => {
    setup();
    fireEvent.click(screen.getAllByText('Pending')[0]);
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /In progress/ }));
    expect(screen.getByText('Streetlight not working')).toBeTruthy();
  });

  it('switches to Urdu, right to left', () => {
    setup();
    fireEvent.click(screen.getByText('اردو'));
    expect(screen.getByText('خوش آمدید، عائشہ')).toBeTruthy();
    expect(document.querySelector('.app')?.getAttribute('dir')).toBe('rtl');
  });

  it('report flow: photo, location, duplicate warning, submit', async () => {
    const store = setup();
    store.uploadPhoto = async () => 'data:image/jpeg;base64,AA==';
    fireEvent.click(screen.getByText('Report a New Issue'));
    const file = new File(['x'], 'p.jpg', { type: 'image/jpeg' });
    URL.createObjectURL = () => 'blob:test';
    const input = document.querySelector('input[capture]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm location' }));
    const submit = screen.getByRole('button', { name: 'Submit complaint' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Garbage/ }));
    expect(screen.getByText('Already reported nearby')).toBeTruthy();
    expect(submit.disabled).toBe(true);
    fireEvent.click(screen.getByText('Mine is different, continue'));
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    expect(await screen.findByText('Complaint received')).toBeTruthy();
    await waitFor(() => expect(store.snapshot().complaints[0].status).toBe('Pending'));
    fireEvent.click(screen.getByText('Track this complaint'));
    expect(screen.getByText('Solid Waste Management')).toBeTruthy();
  });
});

describe('seed photos', () => {
  it('every seeded complaint has a before photo; resolved ones have an after photo', () => {
    const cs = new ShehriStore().snapshot().complaints;
    expect(cs.every((c) => c.beforePhoto.startsWith('seed/'))).toBe(true);
    expect(cs.find((c) => c.id === 'KHI-2611-03112')!.afterPhoto).toBe('seed/garbage-after.svg');
  });

  it('fills photos into data saved before the seed had them', () => {
    const old = new ShehriStore().snapshot().complaints.map((c) => ({ ...c, beforePhoto: '', afterPhoto: c.afterPhoto ? 'uploaded' : '' }));
    localStorage.setItem('shehri-awaz-db-v1', JSON.stringify({ complaints: old }));
    const c = new ShehriStore().snapshot().complaints.find((x) => x.id === 'KHI-2611-04688')!;
    expect(c.beforePhoto).toBe('seed/streetlight-before.svg');
    expect(c.afterPhoto).toBe('seed/streetlight-after.svg');
  });
});
