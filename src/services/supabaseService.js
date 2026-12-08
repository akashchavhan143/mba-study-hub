import { supabase } from '../lib/supabaseClient';

const required = () => { if (!supabase) throw new Error('Supabase is not configured.'); };
const read = async (table, order = 'display_order') => {
  required();
  const { data, error } = await supabase.from(table).select('*').order(order, { ascending: true });
  if (error) throw error;
  return data;
};

export const supabaseService = {
  async getSemesters() { return read('semesters'); },
  async getSubjectsBySemester(semesterId) {
    required(); const { data, error } = await supabase.from('subjects').select('*').eq('semester_id', semesterId).order('display_order'); if (error) throw error; return data;
  },
  async getUnitsBySubject(subjectId) {
    required(); const { data, error } = await supabase.from('units').select('*').eq('subject_id', subjectId).order('display_order'); if (error) throw error; return data;
  },
  async getAllSubjects() { return read('subjects'); },
  async getUnitById(unitId) {
    required(); const { data, error } = await supabase.from('units').select('*').eq('id', unitId).single(); if (error) throw error; return data;
  },
  async getResourcesByUnit(unitId) {
    required(); const { data, error } = await supabase.from('study_resources').select('*').eq('unit_id', unitId).eq('status', 'APPROVED').order('display_order'); if (error) throw error; return data;
  },
  async getQuestionsByUnit(unitId) {
    required();
    const { data, error } = await supabase.from('questions').select('*').eq('unit_id', unitId).eq('status', 'APPROVED').order('created_at');
    if (error) throw error;
    return data;
  },
  async getAllResources() { return read('study_resources'); },
  async getAllQuestions() { return read('questions', 'created_at'); },
  async getShortNoteByUnit(unitId) {
    required();
    const { data, error } = await supabase.from('unit_short_notes').select('*').eq('unit_id', unitId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async getAllShortNotes() { return read('unit_short_notes', 'updated_at'); },
  async getMySubmissions(userId) {
    required();
    const [resourcesResult, questionsResult] = await Promise.all([
      supabase.from('study_resources').select('*').eq('submitted_by', userId).order('created_at', { ascending: false }),
      supabase.from('questions').select('*').eq('submitted_by', userId).order('created_at', { ascending: false }),
    ]);
    if (resourcesResult.error) throw resourcesResult.error;
    if (questionsResult.error) throw questionsResult.error;
    return [
      ...resourcesResult.data.map(row => ({ ...row, submission_kind: 'RESOURCE' })),
      ...questionsResult.data.map(row => ({ ...row, submission_kind: 'QUESTION' })),
    ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },
  async getUserRole(userId) {
    required();
    const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data?.role || 'user';
  },
  async getAllUnits() { return read('units'); }
};
