import { getVisitContext } from '../src/visitApi';

describe('visit context API', () => {
  const context = { scope: 'Skenario demo Kota Bandung', demo: true };
  const sampleWeather = {
    temperature_c: 21.5,
    feels_like_c: 21.0,
    humidity: 80,
    condition: 'Rain',
    description: 'hujan sedang',
    icon: '10d',
    weather_code: 501,
    wind_speed_ms: 3.4,
    source: 'openweathermap' as const,
  };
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

  it('accepts a full response with weather, crowd level, and warnings', async () => {
    const result = {
      ...context,
      hazards: { status: 'empty', items: [] },
      facilities: { status: 'ready', items: [] },
      weather: sampleWeather,
      crowd_level: 'high',
      best_visit_time: 'Hari kerja pukul 06.30–09.00 WIB.',
      warnings: ['Terpantau hujan di sekitar destinasi.'],
    };
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true, json: async () => result,
    } as Response);

    await expect(getVisitContext('lembah-ranu', signal)).resolves.toEqual(result);
  });

  it('accepts a weather section response', async () => {
    const result = {
      ...context,
      weather: sampleWeather,
      crowd_level: 'moderate',
      warnings: [],
    };
    const request = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true, json: async () => result,
    } as Response);

    await expect(getVisitContext('lembah-ranu', signal, 'weather')).resolves.toEqual(result);
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/visit-context\/lembah-ranu\?section=weather$/),
      expect.objectContaining({ signal }),
    );
  });

  it('accepts a non-Bandung full response with weather and crowd but without hazards/facilities', async () => {
    const result = {
      scope: 'Kawasan Kawah Putih, Rancabali, Kabupaten Bandung',
      demo: false,
      weather: sampleWeather,
      crowd_level: 'moderate',
      best_visit_time: 'Hari kerja pukul 06.30–09.00 WIB.',
      warnings: [],
    };
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true, json: async () => result,
    } as Response);

    await expect(getVisitContext('kawah-putih', signal)).resolves.toEqual(result);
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

  it('rejects a response with an invalid crowd level or malformed weather', async () => {
    const badCrowd = {
      ...context,
      hazards: { status: 'empty', items: [] },
      crowd_level: 'extreme',
    };
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true, json: async () => badCrowd,
    } as Response);
    await expect(getVisitContext('lembah-ranu', signal)).rejects.toThrow('Format konteks kunjungan');

    const badWeather = {
      ...context,
      hazards: { status: 'empty', items: [] },
      weather: { temperature_c: 'panas' },
    };
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true, json: async () => badWeather,
    } as Response);
    await expect(getVisitContext('lembah-ranu', signal)).rejects.toThrow('Format konteks kunjungan');
  });
});
