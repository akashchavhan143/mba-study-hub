import { supabase } from '../lib/supabaseClient';

const requireClient = () => {
  if (!supabase) throw new Error('Supabase is not configured.');
};

export const submissionService = {
  async submitResource(values, userId) {
    requireClient();
    const { data, error } = await supabase.from('study_resources').insert({
      ...values,
      submitted_by: userId,
      status: 'PENDING',
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
    }).select().single();
    if (error) throw error;
    return data;
  },
  async submitQuestion(values, userId) {
    requireClient();
    const { data, error } = await supabase.from('questions').insert({
      ...values,
      submitted_by: userId,
      status: 'PENDING',
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
    }).select().single();
    if (error) throw error;
    return data;
  },
  async updatePending(table, id, values) {
    requireClient();
    const { data, error } = await supabase.from(table).update(values).eq('id', id).eq('status', 'PENDING').select().single();
    if (error) throw error;
    return data;
  },
  async deletePending(table, id) {
    requireClient();
    const { error } = await supabase.from(table).delete().eq('id', id).eq('status', 'PENDING');
    if (error) throw error;
  },
};
