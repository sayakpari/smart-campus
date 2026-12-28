import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, createDepartment, createStudentDirect } from './helpers.js';
import { Announcement, User } from '../src/models/index.js';

const HOUR = 3600000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);

describe('Announcement feed order', () => {
  let student;
  const feed = async (query = {}) => (await api().get('/api/v1/announcements/feed').set(auth(student.token)).query({ limit: 100, ...query })).body;

  beforeAll(async () => {
    await createAdmin();
    student = await createStudentDirect(await createDepartment());
    const createdBy = (await User.findOne({ role: 'ADMIN' }))._id;
    const make = (title, priority, publishAt) => ({ title, body: 'Body text', audience: 'all', priority, publishAt, createdBy });
    // The least important ones are the newest, so sorting by date alone cannot pass.
    await Announcement.create([
      make('normal new', 'normal', ago(1)), make('normal old', 'normal', ago(5)),
      make('important new', 'important', ago(10)), make('important old', 'important', ago(15)),
      make('urgent new', 'urgent', ago(20)), make('urgent old', 'urgent', ago(25)),
    ]);
    // An older record saved without a priority: written directly, so mongoose adds no default.
    const legacy = make('legacy without priority', undefined, ago(3));
    delete legacy.priority;
    await Announcement.collection.insertOne({ ...legacy, isArchived: false, expiresAt: null });
  });

  const EXPECTED = ['urgent new', 'urgent old', 'important new', 'important old', 'normal new', 'legacy without priority', 'normal old'];

  it('shows urgent, then important, then normal; newest first inside each level; a missing priority counts as normal', async () => {
    expect((await feed()).data.map((a) => a.title)).toEqual(EXPECTED);
  });

  it('keeps the same order across pages, without repeating or losing any', async () => {
    const pages = [];
    for (const page of [1, 2, 3, 4]) pages.push(await feed({ page, limit: 2 }));
    expect(pages.flatMap((p) => p.data.map((a) => a.title))).toEqual(EXPECTED);
    expect(pages[0].meta).toMatchObject({ page: 1, limit: 2, total: 7, totalPages: 4 });
  });

  it('pages stay stable when priority and publish time are identical', async () => {
    const createdBy = (await User.findOne({ role: 'ADMIN' }))._id;
    const publishAt = ago(2);
    await Announcement.create(Array.from({ length: 6 }, (_, i) => ({ title: `tie ${i}`, body: 'Body text', audience: 'all', priority: 'urgent', publishAt, createdBy })));
    const ids = [];
    for (const page of [1, 2, 3]) ids.push(...(await feed({ page, limit: 2 })).data.map((a) => a._id));
    expect(new Set(ids).size).toBe(6);
    // The tie is broken by id, newest record first.
    expect(ids).toEqual([...ids].sort().reverse());
  });

  it('returns the same fields as before and no internal sort field', async () => {
    const [first] = (await feed({ limit: 1 })).data;
    expect(first.createdBy).toEqual({ _id: expect.any(String), name: 'Admin User', role: 'ADMIN' });
    expect(first).toMatchObject({ course: null, department: null, priority: 'urgent' });
    expect(first).not.toHaveProperty('priorityRank');
  });
});
