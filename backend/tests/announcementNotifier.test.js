import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import mongoose from 'mongoose';
import { api, auth, createAcademicFixture, createStudentDirect } from './helpers.js';
import { Announcement, Notification, User } from '../src/models/index.js';
import { deliverAnnouncement, prepareAnnouncementNotifications, runDueAnnouncements } from '../src/services/announcement.service.js';
import { startAnnouncementNotifier } from '../src/jobs/announcementNotifier.js';
import { seedDemoData } from '../src/seeds/demoData.js';

const HOUR = 3600000;
const inHours = (h) => new Date(Date.now() + h * HOUR);

describe('Announcement notifications', () => {
  let fx; let adminId; let everyoneElse;

  beforeAll(async () => {
    fx = await createAcademicFixture();
    adminId = (await User.findOne({ role: 'ADMIN' }))._id;
    everyoneElse = [fx.teacher, fx.s1, fx.s2].map((p) => String(p.user._id)).sort();
  });
  beforeEach(async () => { await Promise.all([Announcement.deleteMany({}), Notification.deleteMany({})]); });
  afterEach(() => vi.restoreAllMocks());

  /** Creates through the API, then moves the publish time directly in the database, as if time had passed. */
  const post = async (body = {}, token = fx.admin.token) => {
    const res = await api().post('/api/v1/announcements').set(auth(token)).send({ title: 'News', body: 'Body text', audience: 'all', ...body });
    expect(res.status).toBe(201);
    return res.body.data;
  };
  const schedule = (body = {}, token) => post({ publishAt: inHours(24).toISOString(), ...body }, token);
  const goLive = (a) => Announcement.collection.updateOne({ _id: new mongoose.Types.ObjectId(a._id) }, { $set: { publishAt: inHours(-1) } });
  const patch = (a, body) => api().patch(`/api/v1/announcements/${a._id}`).set(auth(fx.admin.token)).send(body);
  const notified = async (a) => (await Notification.find({ announcement: a._id }).lean()).map((n) => String(n.user)).sort();
  const status = async (a) => (await Announcement.findById(a._id).select('+notifyStatus').lean()).notifyStatus;

  describe('sending', () => {
    it('notifies nobody before the publish time, and everyone except the author once it is live', async () => {
      const a = await schedule({ title: 'Exam hall change' });
      await runDueAnnouncements();
      expect(await notified(a)).toEqual([]);
      expect(await status(a)).toBe('pending');

      await goLive(a);
      await runDueAnnouncements();
      expect(await notified(a)).toEqual(everyoneElse);
      expect(await status(a)).toBe('done');
      expect(await Notification.findOne({ announcement: a._id }).lean()).toMatchObject({ type: 'announcement', title: 'New announcement: Exam hall change', link: '/announcements' });

      await runDueAnnouncements();
      expect(await notified(a)).toEqual(everyoneElse);
    });

    it('sends each user one notification when many servers run at the same moment', async () => {
      const list = [];
      for (const title of ['One', 'Two', 'Three']) list.push(await schedule({ title }));
      await Promise.all(list.map(goLive));
      await Promise.all(Array.from({ length: 6 }, () => runDueAnnouncements()));
      for (const a of list) expect(await notified(a)).toEqual(everyoneElse);
    });

    it('works out the recipients when sending, not when creating', async () => {
      const a = await schedule({ audience: 'students' });
      const late = await createStudentDirect(fx.department);
      await goLive(a);
      await runDueAnnouncements();
      expect(await notified(a)).toEqual([fx.s1, fx.s2, late].map((s) => String(s.user._id)).sort());
      await User.updateOne({ _id: late.user._id }, { isActive: false });
    });

    it.each(['course', 'department'])('skips deactivated users for the %s audience', async (audience) => {
      await User.updateOne({ _id: fx.s2.user._id }, { isActive: false });
      try {
        const a = await post({ audience, [audience]: String(fx[audience]._id) });
        const users = (await Notification.find({ type: 'announcement' }).lean()).map((n) => String(n.user)).sort();
        expect(users).toEqual([fx.teacher, fx.s1].map((p) => String(p.user._id)).sort());
        expect(await status(a)).toBe('done');
      } finally {
        await User.updateOne({ _id: fx.s2.user._id }, { isActive: true });
      }
    });

    it('does not notify a teacher about their own course announcement', async () => {
      const a = await post({ audience: 'course', course: String(fx.course._id) }, fx.teacher.token);
      expect(await notified(a)).toEqual([fx.s1, fx.s2].map((s) => String(s.user._id)).sort());
    });

    it('does not show the internal status in API responses', async () => {
      const a = await post();
      const feed = (await api().get('/api/v1/announcements/feed').set(auth(fx.s1.token))).body.data[0];
      const listed = (await api().get('/api/v1/announcements').set(auth(fx.admin.token))).body.data[0];
      for (const item of [a, feed, listed]) expect(item).not.toHaveProperty('notifyStatus');
    });
  });

  describe('changes before and after sending', () => {
    it('uses the latest text, audience and time', async () => {
      const a = await schedule({ title: 'Old title' });
      expect((await patch(a, { title: 'New title', audience: 'teachers' })).status).toBe(200);
      await goLive(a);
      await runDueAnnouncements();
      expect(await notified(a)).toEqual([String(fx.teacher.user._id)]);
      expect((await Notification.findOne({ announcement: a._id })).title).toBe('New announcement: New title');
    });

    it('sends nothing when it is deleted, archived or expired; a restored one is sent once', async () => {
      const [deleted, archived, expired] = [await schedule(), await schedule(), await schedule()];
      await Promise.all([deleted, archived, expired].map(goLive));
      await api().delete(`/api/v1/announcements/${deleted._id}`).set(auth(fx.admin.token));
      await api().patch(`/api/v1/announcements/${archived._id}/archive`).set(auth(fx.admin.token));
      await Announcement.collection.updateOne({ _id: new mongoose.Types.ObjectId(expired._id) }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      await runDueAnnouncements();
      expect(await Notification.countDocuments({ type: 'announcement' })).toBe(0);

      await Announcement.updateOne({ _id: archived._id }, { isArchived: false });
      await runDueAnnouncements();
      await runDueAnnouncements();
      expect(await notified(archived)).toEqual(everyoneElse);
    });

    it('never notifies again after an edit or a new date', async () => {
      const a = await post();
      await Notification.deleteMany({}); // even if users have cleared their notifications
      expect((await patch(a, { title: 'Edited', publishAt: inHours(24).toISOString() })).status).toBe(200);
      await goLive(a);
      await runDueAnnouncements();
      expect(await notified(a)).toEqual([]);
    });
  });

  describe('crashes', () => {
    it('an immediate announcement whose sending fails is still saved, and is sent by the next check', async () => {
      vi.spyOn(Notification, 'insertMany').mockRejectedValueOnce(new Error('connection lost'));
      const a = await post();
      expect(await notified(a)).toEqual([]);
      expect(await status(a)).toBe('pending');
      await runDueAnnouncements();
      expect(await notified(a)).toEqual(everyoneElse);
    });

    it('saves nothing when it fails after the notifications are written but before the mark', async () => {
      const a = await schedule();
      await goLive(a);
      vi.spyOn(Announcement, 'updateOne').mockImplementationOnce(() => { throw new Error('crashed'); });
      await expect(deliverAnnouncement(a._id)).rejects.toThrow('crashed');
      expect(await notified(a)).toEqual([]);
      expect(await status(a)).toBe('pending');
      await deliverAnnouncement(a._id);
      expect(await notified(a)).toEqual(everyoneElse);
    });

    it('takes over when another server died while holding the job, once its transaction expires', async () => {
      const a = await schedule();
      await goLive(a);
      const admin = mongoose.connection.db.admin();
      const { was } = await admin.command({ setParameter: 1, transactionLifetimeLimitSeconds: 2 });
      const dead = await mongoose.startSession();
      try {
        // The "dead server" wrote its work but never commits and never cleans up.
        dead.startTransaction();
        await Notification.create([{ user: fx.s1.user._id, title: 'half sent', message: 'x', announcement: a._id }], { session: dead });
        await Announcement.updateOne({ _id: a._id }, { notifyStatus: 'done' }, { session: dead });
        await runDueAnnouncements();
        expect(await notified(a)).toEqual(everyoneElse);
        expect(await Notification.countDocuments({ title: 'half sent' })).toBe(0);
      } finally {
        await admin.command({ setParameter: 1, transactionLifetimeLimitSeconds: was });
        await dead.endSession();
      }
    });

    it('one failing announcement does not block the others', async () => {
      const [bad, good] = [await schedule({ title: 'Bad' }), await schedule({ title: 'Good' })];
      await Promise.all([bad, good].map(goLive));
      const insertMany = Notification.insertMany.bind(Notification);
      vi.spyOn(Notification, 'insertMany').mockImplementation((docs, options) => (
        docs[0].title.endsWith('Bad') ? Promise.reject(new Error('broken')) : insertMany(docs, options)));
      await runDueAnnouncements();
      expect(await notified(good)).toEqual(everyoneElse);
      expect(await status(bad)).toBe('pending');
    });
  });

  describe('database index and older records', () => {
    it('the database refuses a second notification for the same user and announcement only', async () => {
      const [announcement, other] = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
      const make = (extra) => Notification.create({ user: fx.s1.user._id, title: 'T', message: 'M', ...extra });
      await make({ announcement });
      await expect(make({ announcement })).rejects.toThrow(/duplicate key/);
      await make({ announcement: other });
      // Notifications without an announcement are not limited.
      await make();
      await make();
    });

    it('creates the unique index before sending anything', async () => {
      const index = async () => (await Notification.collection.indexes()).find((i) => i.key.announcement);
      await Notification.collection.dropIndex((await index()).name);
      const a = await schedule();
      await goLive(a);
      let indexWhenSending;
      const insertMany = Notification.insertMany.bind(Notification);
      vi.spyOn(Notification, 'insertMany').mockImplementation(async (...args) => { indexWhenSending = await index(); return insertMany(...args); });
      const job = startAnnouncementNotifier();
      await job.tick();
      await job.stop();
      expect(indexWhenSending).toMatchObject({ unique: true, partialFilterExpression: { announcement: { $type: 'objectId' } } });
      expect(await notified(a)).toEqual(everyoneElse);
    });

    it('stays silent for old live announcements but sends old ones still scheduled', async () => {
      const old = (title, publishAt) => ({ title, body: 'Body text', audience: 'all', priority: 'normal', isArchived: false, expiresAt: null, createdBy: adminId, publishAt });
      const { insertedIds } = await Announcement.collection.insertMany([old('old live', inHours(-48)), old('old scheduled', inHours(1))]);
      const [live, scheduled] = Object.values(insertedIds).map((_id) => ({ _id }));
      await prepareAnnouncementNotifications();
      // Rescheduling the old live one must not turn it into a new announcement, even after another restart.
      expect((await patch(live, { publishAt: inHours(5).toISOString() })).status).toBe(200);
      await prepareAnnouncementNotifications();
      await Promise.all([live, scheduled].map(goLive));
      await runDueAnnouncements();
      expect(await notified(live)).toEqual([]);
      expect(await notified(scheduled)).toEqual(everyoneElse);
    });
  });

  describe('every-minute check', () => {
    it('sends what was missed as soon as the server starts', async () => {
      const a = await schedule();
      await goLive(a);
      const job = startAnnouncementNotifier({ intervalMs: 60000 });
      await vi.waitFor(async () => expect(await notified(a)).toEqual(everyoneElse), { timeout: 10000 });
      await job.stop();
    });

    it('never overlaps itself, keeps going after an error, and stops cleanly', async () => {
      const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
      let active = 0; let most = 0; let runs = 0; let finished = 0;
      const job = startAnnouncementNotifier({
        intervalMs: 5,
        prepare: async () => {},
        runDue: async () => {
          runs += 1; active += 1; most = Math.max(most, active);
          await wait(30);
          active -= 1; finished += 1;
          if (runs === 1) throw new Error('database down');
        },
      });
      await vi.waitFor(() => expect(runs).toBeGreaterThanOrEqual(3), { timeout: 5000 });
      await job.stop();
      expect(most).toBe(1);
      expect(finished).toBe(runs); // stop() waited for the running check
      const after = runs;
      await wait(50);
      expect(runs).toBe(after);
    });

    it('tries the preparation again when it fails, and sends nothing until it works', async () => {
      const calls = [];
      let failures = 1;
      const job = startAnnouncementNotifier({
        intervalMs: 5,
        prepare: async () => { calls.push('prepare'); if (failures) { failures -= 1; throw new Error('index not ready'); } },
        runDue: async () => { calls.push('run'); },
      });
      await vi.waitFor(() => expect(calls.length).toBeGreaterThanOrEqual(4), { timeout: 5000 });
      await job.stop();
      expect(calls.slice(0, 4)).toEqual(['prepare', 'prepare', 'run', 'run']);
    });
  });

  // Last: the seed wipes the database.
  it('demo seed announcements never trigger notifications', async () => {
    await seedDemoData({ adminPassword: 'Admin@Test456', demoPassword: 'Demo@Test123' });
    const before = await Notification.countDocuments();
    await prepareAnnouncementNotifications();
    await runDueAnnouncements();
    expect(await Notification.countDocuments()).toBe(before);
    expect(await Announcement.countDocuments({ notifyStatus: 'done' })).toBe(await Announcement.countDocuments());
  }, 120000); // 49 accounts with bcrypt: slow on a laptop running on battery
});
