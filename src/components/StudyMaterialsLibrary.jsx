import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Card, Empty, Form, Input, Modal, Popconfirm, Select,
  Space, Spin, Table, Tag, Typography, Upload, message,
} from 'antd';
import {
  DeleteOutlined, DownloadOutlined, EditOutlined, EyeOutlined,
  FileImageOutlined, FileOutlined, FilePdfOutlined, InboxOutlined,
  PlusOutlined, ReloadOutlined, SearchOutlined,
} from '@ant-design/icons';
import { appConfig } from '../config/appConfig';
import { supabase } from '../lib/supabaseClient';
import { dataService } from '../services/dataService';
import {
  MATERIAL_TYPES, studyMaterialsService,
  validateMaterialFile,
} from '../services/studyMaterialsService';

const { Dragger } = Upload;

function humanSize(bytes = 0) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function materialType(row) {
  const ext = row.file_name?.split('.').pop()?.toLowerCase();
  return MATERIAL_TYPES[ext]?.kind || 'File';
}

function fileIcon(row) {
  if (row.mime_type === 'application/pdf') return <FilePdfOutlined />;
  if (row.mime_type?.startsWith('image/')) return <FileImageOutlined />;
  return <FileOutlined />;
}

function basename(fileName = '') {
  return fileName.replace(/\.[^.]+$/, '') || fileName;
}

export default function StudyMaterialsLibrary({ admin = false, adminId, selectedSemesterId }) {
  const [materials, setMaterials] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState(selectedSemesterId || undefined);
  const [subjectFilter, setSubjectFilter] = useState();
  const [unitFilter, setUnitFilter] = useState();
  const [typeFilter, setTypeFilter] = useState();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [replacementFiles, setReplacementFiles] = useState([]);
  const [previewRow, setPreviewRow] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploadForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const uploadSemesterId = Form.useWatch('semester_id', uploadForm);
  const uploadSubjectId = Form.useWatch('subject_id', uploadForm);
  const editSemesterId = Form.useWatch('semester_id', editForm);
  const editSubjectId = Form.useWatch('subject_id', editForm);

  const reload = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rows, semesterRows, subjectRows, unitRows] = await Promise.all([
        studyMaterialsService.list({ approvedOnly: !admin }),
        dataService.getSemesters(),
        dataService.getAllSubjects(),
        dataService.getAllUnits(),
      ]);
      setMaterials(rows);
      setSemesters(semesterRows);
      setSubjects(subjectRows);
      setUnits(unitRows);
    } catch (error) {
      setLoadError(error.message || 'Could not load study materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, [admin]);
  useEffect(() => {
    if (selectedSemesterId) {
      setSemesterFilter(selectedSemesterId);
      setSubjectFilter(undefined);
      setUnitFilter(undefined);
    }
  }, [selectedSemesterId]);

  const subjectOptionsFor = semesterId => subjects
    .filter(subject => !semesterId || subject.semester_id === semesterId)
    .map(subject => ({ value: subject.id, label: `${subject.code} — ${subject.name}` }));
  const unitOptionsFor = (subjectId, semesterId) => units
    .filter(unit => {
      const subject = subjects.find(item => item.id === unit.subject_id);
      return (!subjectId || unit.subject_id === subjectId) && (!semesterId || subject?.semester_id === semesterId);
    })
    .map(unit => ({ value: unit.id, label: `Unit ${unit.unit_number}: ${unit.title}` }));

  const uploadSubjects = useMemo(() => subjectOptionsFor(uploadSemesterId), [subjects, uploadSemesterId]);
  const uploadUnits = useMemo(() => unitOptionsFor(uploadSubjectId, uploadSemesterId), [units, subjects, uploadSubjectId, uploadSemesterId]);
  const editSubjects = useMemo(() => subjectOptionsFor(editSemesterId), [subjects, editSemesterId]);
  const editUnits = useMemo(() => unitOptionsFor(editSubjectId, editSemesterId), [units, subjects, editSubjectId, editSemesterId]);
  const filterSubjects = useMemo(() => subjectOptionsFor(semesterFilter), [subjects, semesterFilter]);
  const filterUnits = useMemo(() => unitOptionsFor(subjectFilter, semesterFilter), [units, subjects, subjectFilter, semesterFilter]);

  const semesterOfSubject = subjectId => subjects.find(subject => subject.id === subjectId)?.semester_id;
  const subjectOfUnit = unitId => subjects.find(subject => subject.id === units.find(unit => unit.id === unitId)?.subject_id);
  const subjectOfRow = row => subjects.find(subject => subject.id === row.subject_id) || subjectOfUnit(row.unit_id);
  const unitLabel = unitId => {
    const unit = units.find(item => item.id === unitId);
    return unit ? `Unit ${unit.unit_number}: ${unit.title}` : 'Unit';
  };
  const subjectLabel = row => {
    const subject = subjectOfRow(row);
    return subject ? `${subject.code} — ${subject.name}` : 'Subject';
  };
  const semesterLabel = row => {
    const semesterId = row.semester_id || semesterOfSubject(subjectOfRow(row)?.id);
    return semesters.find(semester => semester.id === semesterId)?.name || 'Semester';
  };

  const filteredMaterials = useMemo(() => materials.filter(row => {
    const subject = subjectOfRow(row);
    const semesterId = row.semester_id || subject?.semester_id;
    const semesterOk = !semesterFilter || semesterId === semesterFilter;
    const subjectOk = !subjectFilter || subject?.id === subjectFilter;
    const unitOk = !unitFilter || row.unit_id === unitFilter;
    const typeOk = !typeFilter || materialType(row) === typeFilter;
    const query = search.trim().toLowerCase();
    const textOk = !query || [row.title, row.file_name, row.description].some(value => value?.toLowerCase().includes(query));
    return semesterOk && subjectOk && unitOk && typeOk && textOk;
  }), [materials, semesterFilter, subjectFilter, unitFilter, typeFilter, search, units, subjects]);

  const beforeUpload = (file, isReplacement = false) => {
    const problem = validateMaterialFile(file);
    if (problem) {
      message.error(`${file.name}: ${problem}`);
      return Upload.LIST_IGNORE;
    }
    if (isReplacement) setReplacementFiles([{ uid: file.uid, name: file.name, originFileObj: file }]);
    return false;
  };

  const openUpload = () => {
    uploadForm.resetFields();
    uploadForm.setFieldsValue({ semester_id: semesterFilter || selectedSemesterId || undefined, status: 'APPROVED' });
    setUploadFiles([]);
    setUploadOpen(true);
  };

  const submitUploads = async () => {
    const values = await uploadForm.validateFields();
    const files = uploadFiles.map(item => item.originFileObj || item).filter(Boolean);
    if (!files.length) {
      message.error('Choose at least one file to upload.');
      return;
    }
    const invalid = files.map(validateMaterialFile).find(Boolean);
    if (invalid) {
      message.error(invalid);
      return;
    }
    setBusy(true);
    let succeeded = 0;
    const failures = [];
    for (const file of files) {
      let uploaded;
      try {
        uploaded = await studyMaterialsService.uploadFile(file, { semesterId: values.semester_id, subjectId: values.subject_id, unitId: values.unit_id });
        const fileTitle = (files.length === 1 ? values.title.trim() : `${values.title.trim()} — ${basename(file.name)}`).slice(0, 180);
        try {
          await studyMaterialsService.createMetadata({
            ...uploaded,
            semester_id: values.semester_id,
            subject_id: values.subject_id || null,
            unit_id: values.unit_id || null,
            title: fileTitle,
            description: values.description?.trim() || null,
            status: 'APPROVED',
            created_by: adminId,
            updated_by: adminId,
          });
        } catch (error) {
          await studyMaterialsService.removeFile(uploaded.storage_path).catch(() => {});
          throw error;
        }
        succeeded += 1;
      } catch (error) {
        failures.push(`${file.name}: ${error.message || 'Upload failed'}`);
      }
    }
    setBusy(false);
    if (succeeded) {
      message.success(`${succeeded} file${succeeded === 1 ? '' : 's'} uploaded.`);
      setUploadOpen(false);
      await reload();
    }
    if (failures.length) Modal.error({ title: 'Some files could not be uploaded', content: failures.join('\n') });
  };

  const openEdit = row => {
    const subject = subjectOfRow(row);
    setEditRow(row);
    setReplacementFiles([]);
    editForm.setFieldsValue({
      semester_id: row.semester_id || subject?.semester_id,
      subject_id: row.subject_id || subject?.id,
      unit_id: row.unit_id,
      title: row.title,
      description: row.description || '',
      status: row.status,
    });
  };

  const saveEdit = async () => {
    const values = await editForm.validateFields();
    setBusy(true);
    let replacement;
    try {
      if (replacementFiles[0]) {
        const file = replacementFiles[0].originFileObj || replacementFiles[0];
        replacement = await studyMaterialsService.uploadFile(file, { semesterId: values.semester_id, subjectId: values.subject_id, unitId: values.unit_id });
      }
      const metadata = {
        unit_id: values.unit_id || null,
        subject_id: values.subject_id || null,
        semester_id: values.semester_id,
        title: values.title.trim(),
        description: values.description?.trim() || null,
        status: values.status,
        updated_by: adminId,
        ...(replacement || {}),
      };
      try {
        await studyMaterialsService.updateMetadata(editRow.id, metadata);
      } catch (error) {
        if (replacement) await studyMaterialsService.removeFile(replacement.storage_path).catch(() => {});
        throw error;
      }
      if (replacement) {
        try { await studyMaterialsService.removeFile(editRow.storage_path); }
        catch { message.warning('Details saved, but the previous file could not be removed from storage.'); }
      }
      message.success('Study material updated.');
      setEditRow(null);
      await reload();
    } catch (error) {
      message.error(error.message || 'Could not save study material.');
    } finally {
      setBusy(false);
    }
  };

  const deleteRow = async row => {
    setBusy(true);
    try {
      const result = await studyMaterialsService.deleteMaterial(row);
      if (result.storageCleanupFailed) message.warning('Material metadata was deleted, but its private file could not be removed.');
      else message.success('Study material deleted.');
      await reload();
    } catch (error) {
      message.error(error.message || 'Could not delete the material.');
    } finally {
      setBusy(false);
    }
  };

  const openPreview = async row => {
    setPreviewRow(row);
    setPreviewUrl('');
    setPreviewLoading(true);
    try { setPreviewUrl(await studyMaterialsService.signedUrl(row)); }
    catch (error) { message.error(error.message || 'Could not open this file.'); }
    finally { setPreviewLoading(false); }
  };

  const downloadRow = async row => {
    try {
      const url = await studyMaterialsService.signedUrl(row, true);
      window.location.assign(url);
    } catch (error) { message.error(error.message || 'Could not download this file.'); }
  };

  const columns = [
    { title: 'Material', key: 'material', width: 260, render: (_, row) => <Space className="study-material-title">{fileIcon(row)}<span><b>{row.title}</b><small>{row.file_name}</small></span></Space> },
    { title: 'Type', key: 'type', width: 125, render: (_, row) => <Tag>{materialType(row)}</Tag> },
    { title: 'Semester / subject / unit', key: 'location', width: 280, render: (_, row) => <span>{semesterLabel(row)}<small className="study-material-location">{subjectLabel(row)}<br />{row.unit_id ? unitLabel(row.unit_id) : 'All units'}</small></span> },
    ...(admin ? [{
  title: 'Size',
  dataIndex: 'file_size',
  key: 'file_size',
  width: 90,
  render: humanSize
}] : []),
    ...(admin ? [{ title: 'Visibility', dataIndex: 'status', key: 'status', width: 115, render: status => <Tag color={status === 'APPROVED' ? 'green' : 'gold'}>{status}</Tag> }] : []),
    { title: 'Added On', dataIndex: 'created_at', key: 'created_at', width: 120, render: value => value ? new Date(value).toLocaleDateString() : '—' },
    { title: 'Actions', key: 'actions', width: admin ? 180 : 120, fixed: 'right', render: (_, row) => <Space><Button aria-label={`Preview ${row.file_name}`} icon={<EyeOutlined />} onClick={() => openPreview(row)} /><Button aria-label={`Download ${row.file_name}`} icon={<DownloadOutlined />} onClick={() => downloadRow(row)} />{admin && <Button aria-label={`Edit ${row.file_name}`} icon={<EditOutlined />} onClick={() => openEdit(row)} />} {admin && <Popconfirm title="Delete this file and its metadata?" onConfirm={() => deleteRow(row)}><Button danger aria-label={`Delete ${row.file_name}`} icon={<DeleteOutlined />} /></Popconfirm>}</Space> },
  ];

  if (!supabase || appConfig.dataSource.toUpperCase() !== 'SUPABASE') {
    return <main className="study-materials-page"><Alert type="warning" showIcon message="Supabase is required for study materials" description="Set VITE_APP_DATA_SOURCE=SUPABASE and configure your Supabase URL and anon key. File storage is not available in JSON demo mode." /></main>;
  }

  return (
    <main className="study-materials-page">
      <header className="study-materials-heading">
        <div><span className="admin-eyebrow">MBA STUDY HUB</span><Typography.Title level={2}>{admin ? 'Study Materials Management' : 'Study Materials'}</Typography.Title><Typography.Paragraph>{admin ? 'Upload, organize, preview, and manage files for every unit.' : 'Browse and download approved files for your semester.'}</Typography.Paragraph></div>
        {admin && <Button type="primary" icon={<PlusOutlined />} onClick={openUpload}>Upload materials</Button>}
      </header>

      <Card className="study-materials-filter-card">
        <div className="study-materials-filters">
          <Input allowClear prefix={<SearchOutlined />} placeholder="Search title, filename, or description" value={search} onChange={event => setSearch(event.target.value)} />
          <Select allowClear showSearch optionFilterProp="label" placeholder="All semesters" value={semesterFilter} options={semesters.map(row => ({ value: row.id, label: row.name }))} onChange={value => { setSemesterFilter(value); setSubjectFilter(undefined); setUnitFilter(undefined); }} />
          <Select allowClear showSearch optionFilterProp="label" placeholder="All subjects" value={subjectFilter} options={filterSubjects} onChange={value => { setSubjectFilter(value); setUnitFilter(undefined); }} />
          <Select allowClear showSearch optionFilterProp="label" placeholder="All units" value={unitFilter} options={filterUnits} onChange={setUnitFilter} />
          <Select allowClear placeholder="All file types" value={typeFilter} options={[...new Set(Object.values(MATERIAL_TYPES).map(value => value.kind))].map(kind => ({ value: kind, label: kind }))} onChange={setTypeFilter} />
          <Button icon={<ReloadOutlined />} onClick={reload}>Refresh</Button>
        </div>
      </Card>

      {loadError && <Alert className="study-materials-error" type="error" showIcon message="Could not load materials" description={loadError} action={<Button size="small" onClick={reload}>Retry</Button>} />}
      <Card className="study-materials-table-card" loading={loading}>
        {filteredMaterials.length ? <Table rowKey="id" size="middle" columns={columns} dataSource={filteredMaterials} pagination={{ pageSize: 10, showSizeChanger: true }} scroll={{ x: 1050 }} /> : !loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={search || semesterFilter || subjectFilter || unitFilter || typeFilter ? 'No materials match these filters.' : 'No approved study materials are available yet.'} />}
      </Card>

      <Modal title="Upload study materials" open={uploadOpen} onCancel={() => setUploadOpen(false)} onOk={submitUploads} confirmLoading={busy} okText="Upload files" width={720} destroyOnClose>
        <Form form={uploadForm} layout="vertical" preserve={false}>
          <div className="study-materials-form-grid">
            <Form.Item name="semester_id" label="Semester" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" placeholder="Choose semester" options={semesters.map(row => ({ value: row.id, label: row.name }))} onChange={() => { uploadForm.setFieldsValue({ subject_id: undefined, unit_id: undefined }); }} /></Form.Item>
            <Form.Item name="subject_id" label="Subject (optional)"><Select allowClear showSearch optionFilterProp="label" disabled={!uploadSemesterId} placeholder="Choose subject" options={uploadSubjects} onChange={() => uploadForm.setFieldValue('unit_id', undefined)} /></Form.Item>
            <Form.Item name="unit_id" label="Unit (optional)"><Select allowClear showSearch optionFilterProp="label" disabled={!uploadSemesterId} placeholder="Choose unit" options={uploadUnits} /></Form.Item>
            <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true, message: 'Enter a title' }, { max: 180, message: 'Title must be 180 characters or fewer' }]}><Input placeholder="Title for this material" /></Form.Item>
          </div>
          <Form.Item name="description" label="Description"><Input.TextArea rows={2} maxLength={500} showCount placeholder="Optional details about these materials" /></Form.Item>
          <Dragger multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp" fileList={uploadFiles} beforeUpload={file => beforeUpload(file)} onChange={({ fileList }) => setUploadFiles(fileList)} onRemove={file => setUploadFiles(current => current.filter(item => item.uid !== file.uid))}>
            <p className="ant-upload-drag-icon"><InboxOutlined /></p><p className="ant-upload-text">Select or drag multiple files here</p><p className="ant-upload-hint">PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, JPG/JPEG, PNG, WEBP. Maximum 20 MB each.</p>
          </Dragger>
          <Typography.Text type="secondary">Each file is stored privately. Approved files are available to signed-in users.</Typography.Text>
        </Form>
      </Modal>

      <Modal title="Edit study material" open={Boolean(editRow)} onCancel={() => setEditRow(null)} onOk={saveEdit} confirmLoading={busy} okText="Save changes" width={680} destroyOnClose>
        <Form form={editForm} layout="vertical">
          <div className="study-materials-form-grid">
            <Form.Item name="semester_id" label="Semester" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={semesters.map(row => ({ value: row.id, label: row.name }))} onChange={() => editForm.setFieldsValue({ subject_id: undefined, unit_id: undefined })} /></Form.Item>
            <Form.Item name="subject_id" label="Subject (optional)"><Select allowClear showSearch optionFilterProp="label" options={editSubjects} onChange={() => editForm.setFieldValue('unit_id', undefined)} /></Form.Item>
            <Form.Item name="unit_id" label="Unit (optional)"><Select allowClear showSearch optionFilterProp="label" disabled={!editSemesterId} options={editUnits} /></Form.Item>
            <Form.Item name="status" label="Visibility" rules={[{ required: true }]}><Select options={[{ value: 'APPROVED', label: 'Approved — visible to users' }, { value: 'PENDING', label: 'Pending — admin only' }, { value: 'REJECTED', label: 'Rejected — admin only' }]} /></Form.Item>
          </div>
          <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}><Input maxLength={180} /></Form.Item>
          <Form.Item name="description" label="Description"><Input.TextArea rows={3} maxLength={500} showCount /></Form.Item>
          <Typography.Paragraph type="secondary">Current file: {editRow?.file_name} ({humanSize(editRow?.file_size)})</Typography.Paragraph>
          <Upload maxCount={1} accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp" fileList={replacementFiles} beforeUpload={file => beforeUpload(file, true)} onRemove={() => { setReplacementFiles([]); return true; }}><Button icon={<PlusOutlined />}>Replace file</Button></Upload>
          <Typography.Text type="secondary">Replacement files must be one of the supported types and no larger than 20 MB.</Typography.Text>
        </Form>
      </Modal>

      <Modal title={previewRow?.title || 'Preview material'} open={Boolean(previewRow)} onCancel={() => { setPreviewRow(null); setPreviewUrl(''); }} footer={<Space><Button onClick={() => previewRow && downloadRow(previewRow)} icon={<DownloadOutlined />}>Download</Button><Button onClick={() => { setPreviewRow(null); setPreviewUrl(''); }}>Close</Button></Space>} width={900} className="study-material-preview-modal" destroyOnClose>
        {previewLoading ? <div className="study-material-preview-loading"><Spin size="large" /></div> : previewUrl && previewRow && (previewRow.mime_type === 'application/pdf' ? <iframe title={previewRow.file_name} src={previewUrl} className="study-material-pdf-preview" /> : previewRow.mime_type?.startsWith('image/') ? <img alt={previewRow.title} src={previewUrl} className="study-material-image-preview" /> : <Empty image={fileIcon(previewRow)} description="Preview is not available for this format. Download the file to open it." />)}
      </Modal>
    </main>
  );
}
