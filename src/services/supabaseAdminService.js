import { supabase } from '../lib/supabaseClient';
const check=()=>{if(!supabase)throw new Error('Supabase is not configured.');};
const insert=async(table,payload)=>{check();const {data,error}=await supabase.from(table).insert(payload).select().single();if(error)throw error;return data;};
const update=async(table,id,payload)=>{check();const {data,error}=await supabase.from(table).update(payload).eq('id',id).select().single();if(error)throw error;return data;};
export const supabaseAdminService={
 addSemester:p=>insert('semesters',p), addSubject:p=>insert('subjects',p), addUnit:p=>insert('units',p), addResource:p=>insert('study_resources',p), addQuestion:p=>insert('questions',p), addShortNote:p=>insert('unit_short_notes',p),
 async update(table,id,payload){check();const key=table==='unit_short_notes'?'unit_id':'id';const {data,error}=await supabase.from(table).update(payload).eq(key,id).select().single();if(error)throw error;return data;},
 async delete(table,id){check();const key=table==='unit_short_notes'?'unit_id':'id';const {error}=await supabase.from(table).delete().eq(key,id);if(error)throw error;}
};
