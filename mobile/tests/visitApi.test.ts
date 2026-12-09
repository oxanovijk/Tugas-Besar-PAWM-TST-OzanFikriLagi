import { getVisitContext } from '../src/visitApi';

describe('visit context API', () => {
  const context = { scope: 'Skenario demo Kota Bandung', demo: true };
  const signal = new AbortController().signal;

  afterEach(() => jest.restoreAllMocks());

  it.each([
    { development: false, override: undefined, expected: 'https://gateway.example.test' },
    { development: false, override: 'https://old-vm.example.test', expected: 'https://gateway.example.test' },
    { development: true, override: undefined, expected: 'https://gateway.example.test' },
    { development: true, override: 'http://10.0.2.2:18085', expected: 'http://10.0.2.2:18085' },
  ])('uses $expected with __DEV__=$development and integration override=$override', ({
    development, override, expected,
  }) => {
    const expoGlobals = globalThis as typeof globalThis & { __DEV__: boolean };
    jest.replaceProperty(expoGlobals, '__DEV__', development);
    jest.replaceProperty(process, 'env', {
      ...process.env,
      EXPO_PUBLIC_API_URL: 'https://gateway.example.test/api/',
      EXPO_PUBLIC_INTEGRATION_URL: override,
    });
    jest.isolateModules(() => {
      const { visitApiOrigin } = jest.requireActual<typeof import('../src/visitApi')>('../src/visitApi');
      expect(visitApiOrigin).toBe(expected);
    });
  });

  it('accepts a facilities retry response without a road feed', async () => {
    const result = { ...context, facilities: { status: 'empty', items: [] } };
    const request = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true, json: async () => result,
    } as Response);

    await expect(getVisitContext('lembah-ranu', signal, 'facilities'))
      .resolves.toEqual(result);
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/visit-context\/lembah-ranu\?section=facilities$/),
      expect.objectContaining({ signal }),
    );
  });

  it('rejects a full response with a malformed facilities feed', async () => {
    const result = {
      ...context,
      hazards: { status: 'empty', items: [] },
      facilities: { status: 'ready', items: null },
    };
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true, json: async () => result,
    } as Response);

    await expect(getVisitContext('lembah-ranu', signal)).rejects.toThrow('Format konteks kunjungan');
  });
});
