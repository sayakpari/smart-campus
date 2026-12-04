import { useFetch } from './useFetch.js';
import { departmentService, semesterService, courseService } from '@/services/resources.js';

// Shared look-up lists for select inputs.
export const useDepartmentOptions = (enabled = true) =>
  useFetch(() => departmentService.list({ limit: 100, status: 'active' }), [], { enabled });

export const useSemesterOptions = (enabled = true) => useFetch(() => semesterService.list({ limit: 100 }), [], { enabled });

export const useCourseOptions = (params = {}, enabled = true) =>
  useFetch(() => courseService.list({ limit: 100, ...params }), [JSON.stringify(params)], { enabled });

export const toOptions = (items, label, value = '_id') => (items || []).map((i) => ({ value: i[value], label: typeof label === 'function' ? label(i) : i[label] }));
export const semesterLabel = (s) => (s ? `${s.name} ${s.academicYear}${s.isCurrent ? ' (current)' : ''}` : '');
