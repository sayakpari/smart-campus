import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import axios from 'axios';
import App from '@/App.jsx';

// The real app, with a backend that never replies (Render's free plan while it wakes up).
beforeEach(() => {
  vi.spyOn(axios, 'post').mockReturnValue(new Promise(() => {}));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

const open = (path) => { window.history.pushState({}, '', path); render(<App />); };

describe('While the backend is not responding', () => {
  it('shows /about at once, without a loading message', () => {
    open('/about');
    // No waiting here on purpose: the page must be there on the first render.
    expect(screen.getByRole('heading', { level: 1, name: 'Inspired by my college' })).toBeInTheDocument();
    expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/auth/refresh'), null, expect.anything());
  });

  it('still makes protected pages wait for the session check', () => {
    open('/admin');
    expect(screen.getByText('Loading your workspace...')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/admin');
  });
});
