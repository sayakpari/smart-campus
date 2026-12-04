import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAcademicFixture, createDepartment, createStudentDirect, createCourse } from './helpers.js';
import { Notification } from '../src/models/index.js';

describe('Announcements', () => {
  let fx; let otherDeptStudent;
  beforeAll(async () => {
    fx = await createAcademicFixture();
    otherDeptStudent = await createStudentDirect(await createDepartment());
  });

  it('admin posts to all users and recipients get notifications', async () => {
    const res = await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'Campus closed', body: 'Closed on Monday', audience: 'all' });
    expect(res.status).toBe(201);
    expect(await Notification.countDocuments({ user: fx.s1.user._id, type: 'announcement' })).toBe(1);
    expect(await Notification.countDocuments({ user: fx.teacher.user._id, type: 'announcement' })).toBe(1);
  });

  it('targets students, teachers, departments and courses correctly in feeds', async () => {
    await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'For teachers', body: 'Staff only', audience: 'teachers' });
    await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'Dept news', body: 'Department only', audience: 'department', department: String(fx.department._id) });
    const t = await api().post('/api/v1/announcements').set(auth(fx.teacher.token)).send({ title: 'Course news', body: 'Bring laptops', audience: 'course', course: String(fx.course._id) });
    expect(t.status).toBe(201);

    const titles = async (token) => (await api().get('/api/v1/announcements/feed').set(auth(token))).body.data.map((a) => a.title);
    expect(await titles(fx.s1.token)).toEqual(expect.arrayContaining(['Campus closed', 'Dept news', 'Course news']));
    expect(await titles(fx.s1.token)).not.toContain('For teachers');
    expect(await titles(fx.teacher.token)).toEqual(expect.arrayContaining(['For teachers', 'Course news']));
    const other = await titles(otherDeptStudent.token);
    expect(other).toContain('Campus closed');
    expect(other).not.toContain('Dept news');
    expect(other).not.toContain('Course news');
  });

  it('teachers can only post to their own courses', async () => {
    const res = await api().post('/api/v1/announcements').set(auth(fx.teacher.token)).send({ title: 'Everyone!', body: 'Hello all', audience: 'all' });
    expect(res.status).toBe(403);
    const foreign = await createCourse(fx.department);
    const r2 = await api().post('/api/v1/announcements').set(auth(fx.teacher.token)).send({ title: 'Other', body: 'Not mine', audience: 'course', course: String(foreign._id) });
    expect(r2.status).toBe(403);
    expect((await api().post('/api/v1/announcements').set(auth(fx.s1.token)).send({ title: 'Hi', body: 'Hi there', audience: 'all' })).status).toBe(403);
  });

  it('respects publish and expiry dates', async () => {
    const future = new Date(Date.now() + 7 * 86400000).toISOString();
    await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'Scheduled', body: 'Later', publishAt: future });
    await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'Expired', body: 'Gone', publishAt: new Date(Date.now() - 3 * 86400000).toISOString(), expiresAt: new Date(Date.now() - 86400000).toISOString() });
    const feed = (await api().get('/api/v1/announcements/feed').set(auth(fx.s1.token))).body.data.map((a) => a.title);
    expect(feed).not.toContain('Scheduled');
    expect(feed).not.toContain('Expired');
    const bad = await api().post('/api/v1/announcements').set(auth(fx.admin.token)).send({ title: 'Bad', body: 'Bad dates', publishAt: future, expiresAt: new Date().toISOString() });
    expect(bad.status).toBe(400);
  });

  it('updates, archives and deletes with ownership checks', async () => {
    const list = await api().get('/api/v1/announcements').set(auth(fx.teacher.token));
    expect(list.body.data.every((a) => a.createdBy.name === 'Teacher User')).toBe(true);
    const adminPost = (await api().get('/api/v1/announcements').set(auth(fx.admin.token)).query({ search: 'Campus' })).body.data[0];
    expect((await api().patch(`/api/v1/announcements/${adminPost._id}`).set(auth(fx.teacher.token)).send({ title: 'Hijack' })).status).toBe(403);
    const upd = await api().patch(`/api/v1/announcements/${adminPost._id}`).set(auth(fx.admin.token)).send({ title: 'Campus closed Monday' });
    expect(upd.body.data.title).toBe('Campus closed Monday');
    const arch = await api().patch(`/api/v1/announcements/${adminPost._id}/archive`).set(auth(fx.admin.token));
    expect(arch.body.data.isArchived).toBe(true);
    expect((await api().get('/api/v1/announcements/feed').set(auth(fx.s1.token))).body.data.map((a) => a.title)).not.toContain('Campus closed Monday');
    expect((await api().delete(`/api/v1/announcements/${adminPost._id}`).set(auth(fx.admin.token))).status).toBe(200);
  });
});

describe('Notifications', () => {
  let fx;
  beforeAll(async () => { fx = await createAcademicFixture(); });

  it('lists, counts unread, marks read and mark-all-read', async () => {
    await Notification.insertMany([1, 2, 3].map((i) => ({ user: fx.s1.user._id, title: `N${i}`, message: 'msg' })));
    await Notification.create({ user: fx.s2.user._id, title: 'Other', message: 'Not yours' });

    const count = await api().get('/api/v1/notifications/unread-count').set(auth(fx.s1.token));
    expect(count.body.data.count).toBe(3);
    const list = await api().get('/api/v1/notifications').set(auth(fx.s1.token));
    expect(list.body.data).toHaveLength(3);
    expect(list.body.meta.unreadCount).toBe(3);

    const first = list.body.data[0]._id;
    const read = await api().patch(`/api/v1/notifications/${first}/read`).set(auth(fx.s1.token));
    expect(read.body.data.isRead).toBe(true);
    expect((await api().get('/api/v1/notifications/unread-count').set(auth(fx.s1.token))).body.data.count).toBe(2);

    const unreadOnly = await api().get('/api/v1/notifications').set(auth(fx.s1.token)).query({ unread: 'true' });
    expect(unreadOnly.body.data).toHaveLength(2);

    const all = await api().patch('/api/v1/notifications/read-all').set(auth(fx.s1.token));
    expect(all.body.data.updated).toBe(2);
    expect((await api().get('/api/v1/notifications/unread-count').set(auth(fx.s1.token))).body.data.count).toBe(0);
  });

  it("users cannot read or modify other users' notifications", async () => {
    const other = await Notification.findOne({ user: fx.s2.user._id });
    expect((await api().patch(`/api/v1/notifications/${other._id}/read`).set(auth(fx.s1.token))).status).toBe(404);
    expect((await api().delete(`/api/v1/notifications/${other._id}`).set(auth(fx.s1.token))).status).toBe(404);
    expect((await Notification.findById(other._id)).isRead).toBe(false);
  });
});
