import { getVisitContext } from '../src/visitApi';

describe('visit context API', () => {
  const context = { scope: 'Skenario demo Kota Bandung', demo: true };
  const signal = new AbortController().signal;

  afterEach(() => jest.restoreAllMocks());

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
