import { ApiError, createApiService } from '../src/ApiService';
import { validateLogin, validateRegistration } from '../src/loginValidation';

describe('account API', () => {
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const account = { id: 'account-demo', email: 'demo@example.test' };
  const token = 'test-session';
  const api = createApiService('https://jejaknusantara.example/api/', request);

  beforeEach(() => request.mockReset());

  it('posts login JSON and preserves the password exactly', async () => {
    request.mockResolvedValue({ ok: true, json: async () => ({
      access_token: token, token_type: 'bearer', expires_in: 3600, user: account,
    }) } as Response);

    await expect(api.login(' demo@example.test ', ' synthetic pass '))
      .resolves.toMatchObject({ access_token: token, user: account });
    expect(request).toHaveBeenCalledWith(
      'https://jejaknusantara.example/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo@example.test', password: ' synthetic pass ' }),
      }),
    );
  });

  it('accepts a signed token with three JWT segments', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.signature';
    request.mockResolvedValue({ ok: true, json: async () => ({
      access_token: jwt, token_type: 'bearer', expires_in: 3600, user: account,
    }) } as Response);

    await expect(api.login(account.email, 'synthetic pass'))
      .resolves.toMatchObject({ access_token: jwt });
  });

  it('sends registration over the same credential-protected request path as login', async () => {
    const user = { ...account, username: 'jejak.baru' };
    request.mockResolvedValue({ ok: true, json: async () => ({
      access_token: token, token_type: 'bearer', expires_in: 3600, user,
    }) } as Response);

    const password = ' synthetic password ';
    await expect(api.register({ username: ' jejak.baru ', email: ' demo@example.test ', password }))
      .resolves.toMatchObject({ user });
    expect(request).toHaveBeenCalledWith('https://jejaknusantara.example/api/auth/register', expect.objectContaining({
      method: 'POST', redirect: 'error', body: JSON.stringify({ username: user.username, email: user.email, password }),
    }));
  });

  it('uses authenticated idempotent bookmark requests and decodes the list', async () => {
    const item = { id: 'place/id', name: 'Tempat Uji', category: 'Alam', region: 'Jawa Barat', description: 'Contoh' };
    request.mockResolvedValueOnce({ ok: true, json: async () => [item] } as Response);
    request.mockResolvedValue({ ok: true, status: 204 } as Response);
    await expect(api.listFavorites(token)).resolves.toEqual([item]);
    await api.setFavorite(token, item.id, true);
    await api.setFavorite(token, item.id, false);
    const authorization = { Accept: 'application/json', Authorization: 'Bearer ' + token };
    expect(request).toHaveBeenNthCalledWith(1, 'https://jejaknusantara.example/api/me/favorites', expect.objectContaining({ headers: authorization }));
    for (const [index, method] of [[2, 'PUT'], [3, 'DELETE']] as const) {
      expect(request).toHaveBeenNthCalledWith(index, 'https://jejaknusantara.example/api/me/favorites/place%2Fid', expect.objectContaining({
        method, headers: authorization, redirect: 'error',
      }));
    }
  });

  it('sends the bearer token to profile and treats logout as an empty response', async () => {
    const json = jest.fn().mockResolvedValue(account);
    request.mockResolvedValueOnce({ ok: true, json } as unknown as Response);
    request.mockResolvedValueOnce({ ok: true, status: 204, json } as unknown as Response);

    await expect(api.getAccount(token)).resolves.toEqual(account);
    await expect(api.logout(token)).resolves.toBeUndefined();
    expect(request).toHaveBeenNthCalledWith(2,
      'https://jejaknusantara.example/api/auth/logout',
      expect.objectContaining({
        method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      }),
    );
    expect(json).toHaveBeenCalledTimes(1);
  });

  it('preserves rate-limit information without reading an error body', async () => {
    const json = jest.fn();
    request.mockResolvedValue({
      ok: false, status: 429, headers: new Headers({ 'Retry-After': '30' }), json,
    } as unknown as Response);

    await expect(api.login(account.email, 'synthetic pass'))
      .rejects.toMatchObject({ name: 'ApiError', status: 429, retryAfter: 30 } satisfies Partial<ApiError>);
    expect(json).not.toHaveBeenCalled();
  });

  it('requires HTTPS for credentials except on an explicitly enabled local dev origin', async () => {
    request.mockResolvedValue({ ok: true, json: async () => account } as Response);
    await expect(createApiService('http://10.0.2.2:8080', request).getAccount(token))
      .rejects.toThrow('HTTPS');
    await expect(createApiService('http://192.168.0.8', request, true).getAccount(token))
      .rejects.toThrow('HTTPS');
    await expect(createApiService('http://10.0.2.2:8080', request, true).getAccount(token))
      .resolves.toEqual(account);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('login field limits', () => {
  it('measures the password in Unicode characters without trimming it', () => {
    expect(validateLogin('demo@example.test', ' '.repeat(15))).toEqual({});
    expect(validateLogin('demo@example.test', '😀'.repeat(128))).toEqual({});
    expect(validateLogin('demo@example.test', '😀'.repeat(129))).toHaveProperty('password');
  });

  it('requires a username and the minimum password length only for registration', () => {
    expect(validateRegistration('student.1', 'demo@example.test', 'long demo password')).toEqual({});
    expect(validateRegistration('x y', 'demo@example.test', 'short')).toHaveProperty('username');
    expect(validateRegistration('student.1', 'demo@example.test', 'short')).toHaveProperty('password');
    expect(validateLogin('demo@example.test', 'short')).toEqual({});
  });
});
