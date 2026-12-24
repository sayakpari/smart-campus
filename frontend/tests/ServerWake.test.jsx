import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import ServerWakeBanner from '@/components/ServerWakeBanner.jsx';
import { AuthProvider, useAuth } from '@/context/AuthContext.jsx';
import { isServerWakingError, parseError, reportServerStatus } from '@/services/api.js';

const networkError = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const healthy = { data: { success: true } };

afterEach(() => {
  vi.restoreAllMocks();
  act(() => reportServerStatus('ok'));
});

describe('isServerWakingError / parseError', () => {
  it('treats no response, timeouts and gateway errors as "waking up", real API errors not', () => {
    expect(isServerWakingError(networkError)).toBe(true);
    expect(isServerWakingError({ code: 'ECONNABORTED' })).toBe(true);
    expect(isServerWakingError({ response: { status: 503 } })).toBe(true);
    expect(isServerWakingError({ response: { status: 502 } })).toBe(true);
    expect(isServerWakingError({ response: { status: 400 } })).toBe(false);
    expect(isServerWakingError({ response: { status: 401 } })).toBe(false);
  });

  it('does not blame the server when the device itself is offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(isServerWakingError(networkError)).toBe(false);
    expect(parseError(networkError).message).toMatch(/check your connection/i);
  });

  it('gives a friendly waking-up message, but keeps real API messages', () => {
    expect(parseError(networkError)).toMatchObject({ waking: true, message: expect.stringMatching(/waking up/i) });
    expect(parseError({ response: { status: 400, data: { message: 'Invalid email or password' } } }).message).toBe('Invalid email or password');
  });
});

describe('ServerWakeBanner', () => {
  it('stays hidden while the server is fine', () => {
    render(<ServerWakeBanner />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the waking message and "Retry now" checks the server until it is ready', async () => {
    const get = vi.spyOn(axios, 'get').mockRejectedValueOnce(networkError).mockResolvedValueOnce(healthy);
    render(<ServerWakeBanner pollMs={60000} />);
    act(() => reportServerStatus('waking'));
    expect(await screen.findByText(/server is waking up/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /retry now/i }));
    expect(await screen.findByText(/attempt 2/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /retry now/i }));
    expect(await screen.findByText(/server is ready/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload page/i })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(expect.stringMatching(/\/health$/), expect.any(Object));
  });

  it('checks again automatically', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue(healthy);
    render(<ServerWakeBanner pollMs={20} />);
    act(() => reportServerStatus('waking'));
    expect(await screen.findByText(/server is ready/i)).toBeInTheDocument();
  });

  it('stops automatic checks after the limit and offers a manual retry', async () => {
    vi.spyOn(axios, 'get').mockRejectedValue(networkError);
    render(<ServerWakeBanner pollMs={10} maxTries={2} />);
    act(() => reportServerStatus('waking'));
    expect(await screen.findByText(/not responding yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry now/i })).toBeEnabled();
  });
});

describe('Session restore during a cold start', () => {
  function Probe() {
    const { user, initializing } = useAuth();
    return <p>{initializing ? 'loading' : user ? `hello ${user.name}` : 'logged out'}</p>;
  }

  it('keeps waiting instead of logging the user out, then restores the session once the server is up', async () => {
    const post = vi.spyOn(axios, 'post')
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce({ data: { data: { accessToken: 'tok', user: { id: 'u1', name: 'Sam', role: 'STUDENT' } } } });
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.getByText('loading')).toBeInTheDocument();
    act(() => reportServerStatus('ok'));
    expect(await screen.findByText('hello Sam')).toBeInTheDocument();
  });

  it('still shows the login state when there is simply no session', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue({ response: { status: 401, data: { message: 'No refresh token' } } });
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText('logged out')).toBeInTheDocument();
  });
});
