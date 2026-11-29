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
    required(); const { data, error } = await supabase.from('study_resources').select('*').eq('unit_id', unitId).order('display_order'); if (error) throw error; return data;
  },
  async getQuestionsByUnit(unitId) {
    required();
    const { data, error } = await supabase.from('questions').select('*').eq('unit_id', unitId).order('created_at');
    if (error) throw error;
    return data;
  },
  async getAllResources() { return read('study_resources'); },
  async getAllQuestions() { return read('questions', 'created_at'); },
  async getAllUnits() { return read('units'); }
};
