import { supabase } from '../lib/supabaseClient';

export const STUDY_MATERIALS_BUCKET = 'study-materials';
export const MAX_MATERIAL_SIZE = 20 * 1024 * 1024;

export const MATERIAL_TYPES = {
  pdf: { mime: 'application/pdf', kind: 'PDF' },
  doc: { mime: 'application/msword', kind: 'Document' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'Document' },
  ppt: { mime: 'application/vnd.ms-powerpoint', kind: 'Presentation' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', kind: 'Presentation' },
  xls: { mime: 'application/vnd.ms-excel', kind: 'Spreadsheet' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'Spreadsheet' },
  jpg: { mime: 'image/jpeg', kind: 'Image' },
  jpeg: { mime: 'image/jpeg', kind: 'Image' },
  png: { mime: 'image/png', kind: 'Image' },
  webp: { mime: 'image/webp', kind: 'Image' },
};

const requireSupabase = () => {
  if (!supabase) throw new Error('Supabase is not configured.');
};

export function getMaterialType(fileName) {
  const extension = String(fileName || '').split('.').pop()?.toLowerCase();
  return Object.prototype.hasOwnProperty.call(MATERIAL_TYPES, extension) ? MATERIAL_TYPES[extension] : null;
}

export function validateMaterialFile(file) {
  if (!file) return 'Choose a file.';
  if (!getMaterialType(file.name)) return 'This file type is not supported.';
  if (file.size <= 0) return 'The selected file is empty.';
  if (file.size > MAX_MATERIAL_SIZE) return 'Each file must be 20 MB or smaller.';
  return null;
}

function safeFileName(name) {
  return String(name || 'material')
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'material';
}

function fileId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const studyMaterialsService = {
  async list({ approvedOnly = false } = {}) {
    requireSupabase();
    let query = supabase.from('study_notes').select('*').order('created_at', { ascending: false });
    if (approvedOnly) query = query.eq('status', 'APPROVED');
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async uploadFile(file, { semesterId, subjectId, unitId } = {}) {
    requireSupabase();
    const validationError = validateMaterialFile(file);
    if (validationError) throw new Error(`${file.name}: ${validationError}`);
    if (!semesterId) throw new Error('Choose a semester for this file.');
    const fileType = getMaterialType(file.name);
    const path = `${unitId || subjectId || semesterId}/${fileId()}-${safeFileName(file.name)}`;
    const { error } = await supabase.storage.from(STUDY_MATERIALS_BUCKET).upload(path, file, {
      cacheControl: '3600',
      contentType: fileType.mime,
      upsert: false,
    });
    if (error) throw error;
    return {
      storage_path: path,
      file_name: file.name,
      mime_type: fileType.mime,
      file_size: file.size,
    };
  },

  async createMetadata(payload) {
    requireSupabase();
    const { data, error } = await supabase.from('study_notes').insert(payload).select().single();
    if (error) throw error;
    return data;
  },

  async updateMetadata(id, payload) {
    requireSupabase();
    const { data, error } = await supabase.from('study_notes').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },

  async removeFile(path) {
    requireSupabase();
    const { error } = await supabase.storage.from(STUDY_MATERIALS_BUCKET).remove([path]);
    if (error) throw error;
  },

  async deleteMetadata(id) {
    requireSupabase();
    const { error } = await supabase.from('study_notes').delete().eq('id', id);
    if (error) throw error;
  },

  async deleteMaterial(row) {
    await this.deleteMetadata(row.id);
    try {
      await this.removeFile(row.storage_path);
      return { storageCleanupFailed: false };
    } catch {
      return { storageCleanupFailed: true };
    }
  },

  async signedUrl(row, download = false) {
    requireSupabase();
    const options = download ? { download: row.file_name } : undefined;
    const { data, error } = await supabase.storage.from(STUDY_MATERIALS_BUCKET).createSignedUrl(row.storage_path, 60 * 10, options);
    if (error) throw error;
    return data.signedUrl;
  },
};
