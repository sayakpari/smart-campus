import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AppRoutes from '@/routes/AppRoutes.jsx';
import { COLLEGE_PHOTOS } from '@/data/collegePhotos.js';
import { renderWithProviders } from './utils.jsx';

const NOTICE = 'This is a personal student project. It is not an official website of Netaji Subhash Engineering College.';
const open = async (route = '/about') => {
  const view = renderWithProviders(<AppRoutes />, { route });
  if (route === '/about') await screen.findByRole('heading', { level: 1, name: 'Inspired by my college' }, { timeout: 5000 });
  return view;
};

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

describe('About page', () => {
  it('opens without login and shows the college, the author and the links', async () => {
    await open();
    expect(screen.getByText('Netaji Subhash Engineering College, Kolkata')).toBeInTheDocument();
    expect(screen.getByText('Built by Sayak Pari, B.Tech CSBS, 2021-2025')).toBeInTheDocument();
    for (const role of ['Admin', 'Teacher', 'Student']) expect(screen.getByRole('heading', { name: role })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /github repository/i })).toHaveAttribute('href', 'https://github.com/sayakpari/smart-campus');
    expect(screen.getByRole('link', { name: /portfolio/i })).toHaveAttribute('href', 'https://sayakpari.github.io/Potfolio/');
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  it('shows the "not official" notice before anything about the college', async () => {
    await open();
    const notice = screen.getByRole('note');
    expect(notice).toHaveTextContent(NOTICE);
    const title = screen.getByRole('heading', { level: 1 });
    expect(notice.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('gives every photo alt text and a full credit, and loads the gallery lazily', async () => {
    await open();
    const figures = screen.getAllByRole('figure');
    expect(figures).toHaveLength(COLLEGE_PHOTOS.length);
    figures.forEach((figure, i) => {
      const photo = COLLEGE_PHOTOS[i];
      const img = within(figure).getByRole('img', { name: photo.alt });
      expect(photo.alt.length).toBeGreaterThan(20);
      if (i > 0) expect(img).toHaveAttribute('loading', 'lazy');
      expect(figure).toHaveTextContent(photo.title);
      expect(figure).toHaveTextContent(`by ${photo.author}`);
      expect(figure).toHaveTextContent(`Changes: ${photo.changes}`);
      expect(within(figure).getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute('href', photo.source);
      expect(within(figure).getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/');
    });
    expect(screen.getByText(/plaque blurred/)).toBeInTheDocument();
  });

  it('has a small file and an entry in PHOTO_CREDITS.md for every photo', () => {
    const credits = readFileSync('../docs/PHOTO_CREDITS.md', 'utf8');
    for (const { src, source, author, changes } of COLLEGE_PHOTOS) {
      const file = `public${src}`;
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeLessThan(220_000);
      const row = credits.split('\n').find((line) => line.includes(src.split('/').pop()));
      for (const part of [source, author, changes]) expect(row).toContain(part);
    }
  });
});

describe('Login page', () => {
  it('warns about real passwords and links to the About page', async () => {
    await open('/login');
    expect(screen.getByText(/Student project with fictional demo data\. Don't enter your real college password\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: /about this project/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Inspired by my college' }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('uses the demo institution name and never the real college', async () => {
    const { container } = await open('/login');
    expect(container).toHaveTextContent('Smart Campus Institute of Technology (Demo)');
    expect(container).not.toHaveTextContent(/netaji|nsec|Smart Campus University/i);
    expect(container.querySelector('img')).toBeNull();
  });
});
