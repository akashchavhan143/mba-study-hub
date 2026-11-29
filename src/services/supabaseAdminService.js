import { supabase } from '../lib/supabaseClient';
const check=()=>{if(!supabase)throw new Error('Supabase is not configured.');};
const insert=async(table,payload)=>{check();const {data,error}=await supabase.from(table).insert(payload).select().single();if(error)throw error;return data;};
const update=async(table,id,payload)=>{check();const {data,error}=await supabase.from(table).update(payload).eq('id',id).select().single();if(error)throw error;return data;};
export const supabaseAdminService={
 addSemester:p=>insert('semesters',p), addSubject:p=>insert('subjects',p), addUnit:p=>insert('units',p), addResource:p=>insert('study_resources',p), addQuestion:p=>insert('questions',p),
 update,
 async delete(table,id){check();const {error}=await supabase.from(table).delete().eq('id',id);if(error)throw error;}
};
