import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import { BookOutlined, FileAddOutlined, FileTextOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { dataService } from '../services/dataService';
import { submissionService } from '../services/submissionService';
import { appConfig } from '../config/appConfig';
import { supabase } from '../lib/supabaseClient';

const resourceTypes = [
  { value: 'NOTE', label: 'Notes' },
  { value: 'FORMULA', label: 'Formulas' },
  { value: 'EXAMPLE', label: 'Examples' },
  { value: 'NUMERICAL', label: 'Numericals' },
];
const questionTypes = [
  { value: 'DESCRIPTIVE', label: 'Descriptive' },
  { value: 'NUMERICAL', label: 'Numerical' },
  { value: 'MCQ', label: 'Multiple choice' },
];

function statusTag(status) {
  const color = status === 'APPROVED' ? 'green' : status === 'REJECTED' ? 'red' : 'gold';
  return <Tag color={color}>{status || 'PENDING'}</Tag>;
}

export default function Contribute({ user }) {
  const canContribute = appConfig.dataSource.toUpperCase() === 'SUPABASE' && Boolean(supabase);
  const [resourceForm] = Form.useForm();
  const [questionForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const editUnitId = Form.useWatch('unit_id', editForm);
  const questionUnitId = Form.useWatch('unit_id', questionForm);
  const [subjects, setSubjects] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [units, setUnits] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  const reload = async () => {
    const [semesterRows, subjectRows, unitRows, mine] = await Promise.all([
      dataService.getSemesters(),
      dataService.getAllSubjects(),
      dataService.getAllUnits(),
      dataService.getMySubmissions(user.id),
    ]);
    setSemesters(semesterRows);
    setSubjects(subjectRows);
    setUnits(unitRows);
    setSubmissions(mine);
  };
  useEffect(() => {
    reload().catch(error => message.error(error.message || 'Could not load contribution data')).finally(() => setLoading(false));
  }, [user.id]);

  const unitOptions = useMemo(() => units.map(unit => {
    const subject = subjects.find(row => row.id === unit.subject_id);
    const semester = semesters.find(row => row.id === subject?.semester_id);
    return { value: unit.id, label: `${semester?.name || ''} > ${subject?.code || ''} > Unit ${unit.unit_number}: ${unit.title}` };
  }), [units, subjects, semesters]);
  const topicsFor = unitId => (units.find(unit => unit.id === unitId)?.topics || []).map(topic => ({ value: topic, label: topic }));

  const send = async (submit, values, form) => {
    if (!canContribute) { message.error('Set VITE_DATA_SOURCE=SUPABASE to submit content.'); return; }
    setSaving(true);
    try {
      await submit(values, user.id);
      message.success('Submitted for admin review. It will appear publicly after approval.');
      form.resetFields();
      await reload();
    } catch (error) { message.error(error.message || 'Submission failed'); }
    finally { setSaving(false); }
  };
  const saveEdit = async values => {
    const table = editing.submission_kind === 'QUESTION' ? 'questions' : 'study_resources';
    setSaving(true);
    try {
      await submissionService.updatePending(table, editing.id, values);
      message.success('Pending submission updated');
      setEditing(null);
      await reload();
    } catch (error) { message.error(error.message || 'Could not update this submission'); }
    finally { setSaving(false); }
  };
  const deleteMine = async row => {
    const table = row.submission_kind === 'QUESTION' ? 'questions' : 'study_resources';
    try {
      await submissionService.deletePending(table, row.id);
      message.success('Pending submission deleted');
      await reload();
    } catch (error) { message.error(error.message || 'Could not delete this submission'); }
  };
  const openEdit = row => {
    const { submission_kind, status, rejection_reason, reviewed_by, reviewed_at, created_at, updated_at, ...fields } = row;
    editForm.resetFields();
    editForm.setFieldsValue(fields);
    setEditing(row);
  };

  const columns = [
    { title: 'Type', key: 'kind', render: (_, row) => row.submission_kind === 'QUESTION' ? 'Question' : resourceTypes.find(item => item.value === row.resource_type)?.label || 'Resource' },
    { title: 'Title / question', key: 'summary', render: (_, row) => row.submission_kind === 'QUESTION' ? row.question : row.title },
    { title: 'Status', dataIndex: 'status', key: 'status', render: statusTag },
    { title: 'Rejection reason', dataIndex: 'rejection_reason', key: 'rejection_reason', render: value => value || '—' },
    { title: 'Actions', key: 'actions', width: 130, render: (_, row) => row.status === 'PENDING' ? <Space><Button icon={<FileTextOutlined />} onClick={() => openEdit(row)}>Edit</Button><Popconfirm title="Delete this pending submission?" onConfirm={() => deleteMine(row)}><Button danger>Delete</Button></Popconfirm></Space> : <Typography.Text type="secondary">Locked after review</Typography.Text> },
  ];

  const tabItems = [
    { key: 'resource', label: <span><BookOutlined /> Study resource</span>, children: <Form form={resourceForm} layout="vertical" onFinish={values => send(submissionService.submitResource, values, resourceForm)}><Form.Item name="unit_id" label="Unit" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" placeholder="Choose subject unit" options={unitOptions} /></Form.Item><Form.Item name="resource_type" label="Resource type" rules={[{ required: true }]}><Select options={resourceTypes} placeholder="Choose notes, formula, example or numerical" /></Form.Item><Form.Item name="title" label="Title" rules={[{ required: true }]}><Input placeholder="Give this material a clear title" /></Form.Item><Form.Item name="content" label="Content" rules={[{ required: true }]}><Input.TextArea rows={6} placeholder="Write the resource content" /></Form.Item><Button type="primary" htmlType="submit" icon={<FileAddOutlined />} loading={saving}>Submit for review</Button></Form> },
    { key: 'question', label: <span><QuestionCircleOutlined /> Question</span>, children: <Form form={questionForm} layout="vertical" onFinish={values => send(submissionService.submitQuestion, values, questionForm)}><Form.Item name="unit_id" label="Unit" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" placeholder="Choose subject unit" options={unitOptions} onChange={() => questionForm.setFieldValue('topic', undefined)} /></Form.Item><Form.Item name="topic" label="Topic" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" disabled={!questionUnitId} options={topicsFor(questionUnitId)} placeholder="Choose a unit topic" /></Form.Item><Form.Item name="question" label="Question" rules={[{ required: true }]}><Input.TextArea rows={4} placeholder="Write the question" /></Form.Item><Form.Item name="answer" label="Answer or solution"><Input.TextArea rows={4} placeholder="Optional answer or solution" /></Form.Item><div className="admin-input-grid"><Form.Item name="question_type" label="Question type" initialValue="DESCRIPTIVE"><Select options={questionTypes} /></Form.Item><Form.Item name="difficulty" label="Difficulty" initialValue="MEDIUM"><Select options={[{ value: 'EASY', label: 'Easy' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HARD', label: 'Hard' }]} /></Form.Item></div><Form.Item name="marks" label="Marks"><InputNumber min={1} className="full-width" /></Form.Item><Button type="primary" htmlType="submit" icon={<FileAddOutlined />} loading={saving}>Submit for review</Button></Form> },
    { key: 'mine', label: <span><FileTextOutlined /> My submissions ({submissions.length})</span>, children: submissions.length ? <Table rowKey={(row, index) => `${row.submission_kind}-${row.id || index}`} size="small" columns={columns} dataSource={submissions} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 'max-content' }} /> : <Empty description="You have not submitted any content yet." /> },
  ];

  return <main className="admin-page contribute-page">
    <div className="admin-heading"><div><span className="admin-eyebrow"><FileAddOutlined /> COMMUNITY</span><Typography.Title level={2}>Contribute study material</Typography.Title><Typography.Paragraph>Submit notes, formulas, examples, numericals, or questions for admin review.</Typography.Paragraph></div><div className="admin-mark"><BookOutlined /></div></div>
    <Alert className="admin-notice" type="info" showIcon message="Submissions start as pending" description="Your submission is private to you and admins until an admin approves it. You can edit or delete it while it is pending." />
    <Card className="admin-workspace" loading={loading}><Tabs defaultActiveKey="resource" items={tabItems} /></Card>
    <Modal title="Edit pending submission" open={Boolean(editing)} onCancel={() => setEditing(null)} onOk={() => editForm.submit()} confirmLoading={saving} okText="Save changes" destroyOnClose width={680}>
      {editing?.submission_kind === 'QUESTION' ? <Form form={editForm} layout="vertical" onFinish={saveEdit}><Form.Item name="unit_id" label="Unit" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={unitOptions} onChange={() => editForm.setFieldValue('topic', undefined)} /></Form.Item><Form.Item name="topic" label="Topic" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={topicsFor(editUnitId)} /></Form.Item><Form.Item name="question" label="Question" rules={[{ required: true }]}><Input.TextArea rows={4} /></Form.Item><Form.Item name="answer" label="Answer or solution"><Input.TextArea rows={4} /></Form.Item><div className="admin-input-grid"><Form.Item name="question_type" label="Question type"><Select options={questionTypes} /></Form.Item><Form.Item name="difficulty" label="Difficulty"><Select options={[{ value: 'EASY', label: 'Easy' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HARD', label: 'Hard' }]} /></Form.Item></div><Form.Item name="marks" label="Marks"><InputNumber min={1} className="full-width" /></Form.Item></Form> : <Form form={editForm} layout="vertical" onFinish={saveEdit}><Form.Item name="unit_id" label="Unit" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={unitOptions} /></Form.Item><Form.Item name="resource_type" label="Resource type" rules={[{ required: true }]}><Select options={resourceTypes} /></Form.Item><Form.Item name="title" label="Title" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="content" label="Content" rules={[{ required: true }]}><Input.TextArea rows={6} /></Form.Item></Form>}
    </Modal>
  </main>;
}
