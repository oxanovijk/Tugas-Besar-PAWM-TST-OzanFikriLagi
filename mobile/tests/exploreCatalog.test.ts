import { act, createElement } from 'react';

import type { Destination } from '../src/ApiService';
import { catalog } from '../src/catalog';
import { useExploreCatalog } from '../src/useExploreCatalog';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: React.EffectCallback) => require('react').useEffect(effect, [effect]),
}));
jest.mock('../src/catalog', () => ({ catalog: { listDestinations: jest.fn() } }));

it('loads the published union again after leaving a category filter', async () => {
  const valley: Destination = {
    id: 'lembah-ranu', name: 'Lembah Ranu', region: 'Lirang', category: 'Alam', description: 'Lembah demo.',
  };
  const pavilion: Destination = {
    id: 'padepokan-sora', name: 'Padepokan Sora', region: 'Lirang', category: 'Budaya', description: 'Padepokan demo.',
  };
  const temple: Destination = {
    id: 'candi-borobudur', name: 'Candi Borobudur', region: 'Jawa Tengah', category: 'Budaya', description: 'Candi.',
  };
  jest.mocked(catalog.listDestinations)
    .mockResolvedValueOnce([valley, pavilion])
    .mockResolvedValueOnce([temple, pavilion])
    .mockResolvedValueOnce([temple, valley, pavilion]);

  const { JSDOM } = require('jsdom') as { JSDOM: new () => { window: Window & typeof globalThis } };
  const dom = new JSDOM();
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const { createRoot } = require('react-dom/client') as {
    createRoot: (element: Element) => { render: (component: React.ReactNode) => void; unmount: () => void };
  };
  const root = createRoot(document.createElement('div'));
  let result: ReturnType<typeof useExploreCatalog> | undefined;
  function Probe({ category }: { category: string }) {
    result = useExploreCatalog({ category });
    return null;
  }

  try {
    await act(async () => root.render(createElement(Probe, { category: '' })));
    expect(result?.state).toEqual({ status: 'ready', data: [valley, pavilion] });

    await act(async () => root.render(createElement(Probe, { category: 'Budaya' })));
    expect(result?.state).toEqual({ status: 'ready', data: [temple, pavilion] });
    expect(result?.categories).toEqual(['Alam', 'Budaya']);

    await act(async () => root.render(createElement(Probe, { category: '' })));
    expect(result?.state).toEqual({ status: 'ready', data: [temple, valley, pavilion] });
    expect(result?.regions).toEqual(['Jawa Tengah', 'Lirang']);
    expect(catalog.listDestinations).toHaveBeenCalledTimes(3);
    expect(catalog.listDestinations).toHaveBeenLastCalledWith(
      { category: '', query: undefined, region: undefined }, expect.any(AbortSignal),
    );
  } finally {
    await act(async () => root.unmount());
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
    dom.window.close();
  }
});
