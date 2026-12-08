import { appConfig } from '../config/appConfig';
import { jsonService } from './jsonService';
import { supabaseService } from './supabaseService';

const primary = appConfig.dataSource.toUpperCase() === 'SUPABASE' ? supabaseService : jsonService;
const fallback = jsonService;

async function safe(fn) {
  try { return await fn(primary); }
  catch (error) {
    if (primary !== fallback && appConfig.jsonFallback) return fn(fallback);
    throw error;
  }
}

export const dataService = {
  getSemesters: () => safe(p => p.getSemesters()),
  getSubjectsBySemester: id => safe(p => p.getSubjectsBySemester(id)),
  getUnitsBySubject: id => safe(p => p.getUnitsBySubject(id)),
  getAllSubjects: () => safe(p => p.getAllSubjects()),
  getUnitById: id => safe(p => p.getUnitById(id)),
  getResourcesByUnit: id => safe(p => p.getResourcesByUnit(id)),
  getQuestionsByUnit: id => safe(p => p.getQuestionsByUnit(id)),
  getAllResources: () => safe(p => p.getAllResources()),
  getAllQuestions: () => safe(p => p.getAllQuestions()),
  getShortNoteByUnit: unitId => safe(p => p.getShortNoteByUnit(unitId)),
  getAllShortNotes: () => safe(p => p.getAllShortNotes()),
  getMySubmissions: userId => safe(p => p.getMySubmissions(userId)),
  getAllUnits: () => safe(p => p.getAllUnits())
};
