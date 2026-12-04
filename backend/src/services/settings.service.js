import { Setting } from '../models/index.js';

export async function getSettings() {
  return Setting.findOneAndUpdate({ key: 'global' }, { $setOnInsert: { key: 'global' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }).lean();
}

export async function updateSettings(data, actor) {
  const update = { ...data, updatedBy: actor.id };
  if (update.gradeScale) update.gradeScale = [...update.gradeScale].sort((a, b) => b.minPercent - a.minPercent);
  return Setting.findOneAndUpdate({ key: 'global' }, update, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }).lean();
}

/** Pure grade calculation from a configurable scale. */
export function calculateGrade(marksObtained, totalMarks, passingMarks, gradeScale) {
  const percentage = totalMarks > 0 ? Math.round((marksObtained / totalMarks) * 10000) / 100 : 0;
  const isPass = marksObtained >= passingMarks;
  const sorted = [...gradeScale].sort((a, b) => b.minPercent - a.minPercent);
  let band = sorted.find((g) => percentage >= g.minPercent) || sorted[sorted.length - 1];
  // A failing mark always maps to the lowest grade, whatever the percentage band says.
  if (!isPass) band = sorted[sorted.length - 1];
  return { percentage, isPass, grade: band.grade, gradePoint: band.gradePoint };
}

/** Attendance percentage = attended sessions / total marked sessions x 100. */
export function attendancePercent({ present = 0, late = 0, absent = 0 }, lateCountsAsPresent = true) {
  const total = present + late + absent;
  if (!total) return null;
  const attended = present + (lateCountsAsPresent ? late : 0);
  return Math.round((attended / total) * 10000) / 100;
}
