import React, { useContext, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tabs,
  Typography,
  message,
} from "antd";
import {
  BookOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  MinusCircleOutlined,
  PlusOutlined,
  ReadOutlined,
  SettingOutlined,
  TeamOutlined,
  PhoneOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { dataService } from "../services/dataService";
import { supabaseAdminService } from "../services/supabaseAdminService";
import { SemesterContext } from "../context/SemesterContext";
import { appConfig } from "../config/appConfig";
import { supabase } from "../lib/supabaseClient";
import MarkdownViewer from "../components/MarkdownViewer";
import StudyMaterialsLibrary from "../components/StudyMaterialsLibrary";
import AdminUsers from "./AdminUsers";

const resourceTypes = [
  { value: "NOTE", label: "Notes" },
  { value: "FORMULA", label: "Formula" },
  { value: "EXAMPLE", label: "Worked example" },
  { value: "NUMERICAL", label: "Solved numerical" },
];
const questionTypes = [
  { value: "DESCRIPTIVE", label: "Descriptive" },
  { value: "NUMERICAL", label: "Numerical" },
  { value: "MCQ", label: "Multiple choice" },
];
const difficulties = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

const normalizeTopics = (value) => {
  const topics = Array.isArray(value)
    ? value
    : String(value || "").split(/[\r\n,]+/);
  return topics.map((topic) => topic.trim()).filter(Boolean);
};

function Manager({
  table,
  title,
  rows,
  fields,
  columns,
  options = {},
  defaults = {},
  readOnly,
  reload,
  addMethod,
  onSave,
}) {
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const unitForQuestion = Form.useWatch("unit_id", form);
  const markdownContent = Form.useWatch("content", form);
  const getOptions = (field) =>
    field.name === "unit_id" && table === "unit_short_notes"
      ? (options[field.source] || []).filter(option => !rows.some(row => row.unit_id === option.value) || editing?.unit_id === option.value)
      : field.name === "topic" && table === "questions"
      ? (
          options.unitRows?.find((unit) => unit.id === unitForQuestion)
            ?.topics || []
        ).map((topic) => ({ value: topic, label: topic }))
      : field.options || options[field.source] || [];

  const openAdd = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue(defaults);
    setOpen(true);
  };
  const openEdit = (row) => {
    const initial = { ...row };
    if (table === "units") initial.topics = normalizeTopics(row.topics);
    if (table === "subjects")
      initial.units = (options.unitRows || [])
        .filter((unit) => unit.subject_id === row.id)
        .map((unit) => ({
          ...unit,
          topics: normalizeTopics(unit.topics),
        }));
    form.resetFields();
    form.setFieldsValue(initial);
    setEditing(row);
    setOpen(true);
  };
  const save = async (values) => {
    const payload = { ...values };
    if (table === "units") payload.topics = normalizeTopics(values.topics);
    setSaving(true);
    try {
      if (onSave) await onSave(payload, editing);
      else if (editing)
        await supabaseAdminService.update(table, table === "unit_short_notes" ? editing.unit_id : editing.id, payload);
      else await supabaseAdminService[addMethod](payload);
      message.success(`${title} ${editing ? "updated" : "added"}`);
      setEditing(null);
      setOpen(false);
      await reload();
    } catch (error) {
      message.error(error.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };
  const remove = async (row) => {
    try {
      await supabaseAdminService.delete(table, table === "unit_short_notes" ? row.unit_id : row.id);
      message.success(`${title} deleted`);
      await reload();
    } catch (error) {
      message.error(error.message || "Delete failed");
    }
  };
  const tableColumns = columns.map((column) => ({
    title: column.title,
    dataIndex: column.name,
    key: column.name,
    ellipsis: true,
    render: (value, row) =>
      column.render
        ? column.render(value, row)
        : Array.isArray(value)
          ? value.join(", ")
          : value || "—",
  }));
  tableColumns.push({
    title: "Actions",
    key: "actions",
    width: 142,
    render: (_, row) => (
      <Space>
        <Button
          disabled={readOnly || (table === "unit_short_notes" && rows.length >= (options.unit_id || []).length)}
          aria-label={`Edit ${title}`}
          icon={<EditOutlined />}
          onClick={() => openEdit(row)}
        />
        <Popconfirm
          title={`Delete this ${title}?`}
          description={
            table === "semesters"
              ? "Its subjects, units, questions, and resources will also be deleted."
              : table === "subjects"
                ? "Its units, questions, and resources will also be deleted."
                : table === "units"
                  ? "Its questions and resources will also be deleted."
                  : undefined
          }
          okText="Delete"
          okButtonProps={{ danger: true }}
          onConfirm={() => remove(row)}
        >
          <Button
            disabled={readOnly}
            danger
            aria-label={`Delete ${title}`}
            icon={<DeleteOutlined />}
          />
        </Popconfirm>
      </Space>
    ),
  });

  const renderField = (field) => {
    if (field.type === "units")
      return (
        <Form.List name="units">
          {(items, { add, remove: removeUnit }) => (
            <div className="admin-unit-fields">
              <div className="admin-form-subhead">
                <strong>Subject units</strong>
                <span>Add topics as tags, separated by commas.</span>
              </div>
              {items.map((item, index) => {
                const hasSavedUnit = Boolean(
                  form.getFieldValue(["units", item.name, "id"]),
                );
                return (
                  <div className="admin-unit-field" key={item.key}>
                    <div className="admin-unit-field-head">
                      <strong>Unit {index + 1}</strong>
                      <Popconfirm
                        title="Remove this unit?"
                        description={
                          hasSavedUnit
                            ? "Saving this change also deletes its questions and study resources."
                            : undefined
                        }
                        okText="Remove"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => removeUnit(item.name)}
                      >
                        <Button
                          type="text"
                          danger
                          icon={<MinusCircleOutlined />}
                          aria-label={`Remove unit ${index + 1}`}
                        />
                      </Popconfirm>
                    </div>
                    <Form.Item name={[item.name, "id"]} hidden>
                      <Input />
                    </Form.Item>
                    <Form.Item
                      name={[item.name, "title"]}
                      label="Unit title"
                      className="subject-unit-title"
                      rules={[{ required: true }]}
                    >
                      <Input placeholder="Unit title" />
                    </Form.Item>
                    <Form.Item
                      name={[item.name, "description"]}
                      label="Description"
                      className="subject-unit-description"
                    >
                      <Input.TextArea
                        rows={1}
                        placeholder="Optional description"
                      />
                    </Form.Item>
                    <Form.Item
                      name={[item.name, "topics"]}
                      label="Topics"
                      className="subject-unit-topics"
                    >
                      <Select
                        mode="tags"
                        tokenSeparators={[","]}
                        open={false}
                        placeholder="Type a topic, then press Enter or comma"
                      />
                    </Form.Item>
                  </div>
                );
              })}
              <Button
                type="dashed"
                onClick={() => add({ title: "", description: "", topics: [] })}
                icon={<PlusOutlined />}
                block
              >
                Add unit
              </Button>
            </div>
          )}
        </Form.List>
      );
    if (field.type === "textarea" || field.type === "markdown")
      return (
        <Input.TextArea
          rows={field.rows || (field.type === "markdown" ? 10 : 3)}
          placeholder={field.placeholder}
        />
      );
    if (field.type === "topics")
      return (
        <Select
          mode="tags"
          tokenSeparators={[","]}
          open={false}
          placeholder="Type a topic, then press Enter or comma"
        />
      );
    if (field.type === "number")
      return <InputNumber min={field.min} className="full-width" />;
    if (field.type === "select")
      return (
        <Select
          showSearch
          optionFilterProp="label"
          options={getOptions(field)}
          placeholder={
            field.placeholder || `Choose ${field.label.toLowerCase()}`
          }
          onChange={
            field.name === "unit_id" && table === "questions"
              ? () => form.setFieldValue("topic", undefined)
              : undefined
          }
        />
      );
    return <Input placeholder={field.placeholder} />;
  };

  return (
    <section className="admin-manager">
      <div className="admin-record-heading">
        <div>
          <Typography.Title level={4}>{title} records</Typography.Title>
          <Typography.Text type="secondary">
            Edit or remove records from this table.
          </Typography.Text>
        </div>
        <Button
          type="primary"
          disabled={readOnly}
          icon={<PlusOutlined />}
          onClick={openAdd}
        >
          Add {title}
        </Button>
      </div>
      <Table
        size="small"
      rowKey={table === "unit_short_notes" ? "unit_id" : "id"}
        columns={tableColumns}
        dataSource={rows}
        pagination={{ pageSize: 7, hideOnSinglePage: true }}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: `No ${title.toLowerCase()} records yet` }}
      />
      <Modal
        className={
          table === "subjects" ? "subject-manager-modal" : "admin-manager-modal"
        }
        title={`${editing ? "Edit" : "Add"} ${title}`}
        open={open}
        onCancel={() => {
          setOpen(false);
          setEditing(null);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={editing ? "Save changes" : `Add ${title}`}
        destroyOnClose
        width={table === "subjects" ? 820 : 720}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={save}
          className={table === "subjects" ? "subject-manager-form" : ""}
        >
          {fields.map((field) =>
            field.type === "units" ? (
              <div
                key={field.name}
                className={table === "subjects" ? "subject-units-field" : ""}
              >
                {renderField(field)}
              </div>
            ) : (
              <React.Fragment key={field.name}>
              <Form.Item
                name={field.name}
                label={field.label}
                className={field.className || ""}
                rules={
                  field.required
                    ? [
                        {
                          required: true,
                          message: `${field.label} is required`,
                        },
                      ]
                    : []
                }
              >
                {renderField(field)}
              </Form.Item>
              {field.type === "markdown" && (
                <div className="admin-markdown-preview">
                  <Typography.Text type="secondary">Markdown preview</Typography.Text>
                  <Card size="small"><MarkdownViewer content={markdownContent || ""} /></Card>
                </div>
              )}
              </React.Fragment>
            ),
          )}
        </Form>
      </Modal>
    </section>
  );
}

function ModerationQueue({ resources, questions, semesters, subjects, units, adminId, reload }) {
  const [rejectForm] = Form.useForm();
  const [rejecting, setRejecting] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [submitterProfiles, setSubmitterProfiles] = useState({});
  const pending = [
    ...resources.filter(row => row.status === "PENDING").map(row => ({ ...row, content_table: "study_resources", content_kind: row.resource_type || "RESOURCE", summary: row.title })),
    ...questions.filter(row => row.status === "PENDING").map(row => ({ ...row, content_table: "questions", content_kind: "QUESTION", summary: row.question })),
  ].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  useEffect(() => {
    const userIds = [...new Set(
      [...resources, ...questions]
        .filter(row => row.status === "PENDING")
        .map(row => row.submitted_by)
        .filter(Boolean),
    )];
    if (!supabase || userIds.length === 0) {
      setSubmitterProfiles({});
      return undefined;
    }

    let active = true;
    supabase
      .from("user_profiles")
      .select("user_id,email,display_name,phone_number")
      .in("user_id", userIds)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setSubmitterProfiles({});
          return;
        }
        setSubmitterProfiles(Object.fromEntries((data || []).map(profile => [profile.user_id, profile])));
      })
      .catch(() => {
        if (active) setSubmitterProfiles({});
      });

    return () => { active = false; };
  }, [resources, questions]);

  const review = async (row, status, reason = null) => {
    setSaving(true);
    try {
      await supabaseAdminService.update(row.content_table, row.id, {
        status,
        rejection_reason: status === "REJECTED" ? reason?.trim() || null : null,
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString(),
      });
      message.success(`Submission ${status.toLowerCase()}`);
      setRejecting(null);
      setViewing(null);
      rejectForm.resetFields();
      await reload();
    } catch (error) { message.error(error.message || "Could not review submission"); }
    finally { setSaving(false); }
  };
  const deleteSubmission = async row => {
    setSaving(true);
    try {
      await supabaseAdminService.delete(row.content_table, row.id);
      message.success("Submission deleted");
      setViewing(null);
      await reload();
    } catch (error) { message.error(error.message || "Could not delete submission"); }
    finally { setSaving(false); }
  };
  const hierarchyFor = row => {
    const unit = units.find(item => item.id === row.unit_id);
    const subject = subjects.find(item => item.id === unit?.subject_id);
    const semester = semesters.find(item => item.id === subject?.semester_id);
    return { unit, subject, semester };
  };
  const columns = [
    { title: "Type", dataIndex: "content_kind", key: "content_kind", render: value => value === "QUESTION" ? "Question" : resourceTypes.find(type => type.value === value)?.label || value },
    { title: "Submission", dataIndex: "summary", key: "summary", ellipsis: true },
    { title: "Submitted by", key: "submitter", render: (_, row) => { const profile = submitterProfiles[row.submitted_by]; return <span className="admin-user-primary">{profile?.display_name || profile?.email || "Unknown user"}<small>{profile?.phone_number || "Phone not provided"}</small></span>; } },
    { title: "Submitted", dataIndex: "created_at", key: "created_at", render: value => value ? new Date(value).toLocaleDateString() : "—" },
    { title: "Actions", key: "actions", width: 120, render: (_, row) => <Button size="small" icon={<EyeOutlined />} onClick={() => setViewing(row)}>Review</Button> },
  ];
  const hierarchy = viewing ? hierarchyFor(viewing) : {};
  return <section className="admin-manager"><div className="admin-record-heading"><div><Typography.Title level={4}>Pending submissions</Typography.Title><Typography.Text type="secondary">View the full submission before approving, rejecting, or deleting it.</Typography.Text></div><Tag color="gold">{pending.length} pending</Tag></div>{pending.length ? <Table rowKey={row => `${row.content_table}-${row.id}`} size="small" columns={columns} dataSource={pending} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: "max-content" }} /> : <Empty description="No content is waiting for review." />}
    <Modal title="Review submission" open={Boolean(viewing)} onCancel={() => setViewing(null)} footer={<Space wrap><Button onClick={() => setViewing(null)}>Close</Button><Popconfirm title="Delete this submission permanently?" onConfirm={() => deleteSubmission(viewing)}><Button danger icon={<DeleteOutlined />}>Delete</Button></Popconfirm><Button danger icon={<CloseOutlined />} onClick={() => { setRejecting(viewing); setViewing(null); rejectForm.resetFields(); }}>Reject</Button><Button type="primary" icon={<CheckOutlined />} loading={saving} onClick={() => review(viewing, "APPROVED")}>Approve</Button></Space>} width={760} destroyOnClose>
      {viewing && <div className="moderation-preview"><Descriptions size="small" bordered column={{ xs: 1, sm: 2 }} className="moderation-submitter"><Descriptions.Item label={<><UserOutlined /> Submitted by</>}>{submitterProfiles[viewing.submitted_by]?.display_name || submitterProfiles[viewing.submitted_by]?.email || "Unknown user"}</Descriptions.Item><Descriptions.Item label={<><PhoneOutlined /> Phone number</>}>{submitterProfiles[viewing.submitted_by]?.phone_number || "Not provided"}</Descriptions.Item></Descriptions><Typography.Paragraph type="secondary">{hierarchy.semester?.name || "Semester"} / {hierarchy.subject?.code} {hierarchy.subject?.name} / Unit {hierarchy.unit?.unit_number}: {hierarchy.unit?.title}</Typography.Paragraph><Typography.Title level={4}>{viewing.content_table === "questions" ? "Question" : viewing.title}</Typography.Title>{viewing.content_table === "questions" ? <><Typography.Paragraph>{viewing.question}</Typography.Paragraph>{viewing.topic && <Typography.Paragraph><b>Topic:</b> {viewing.topic}</Typography.Paragraph>}{viewing.answer && <Card size="small" title="Answer / solution"><MarkdownViewer content={viewing.answer} /></Card>}<Space><Tag>{viewing.question_type}</Tag><Tag>{viewing.difficulty}</Tag>{viewing.marks && <Tag>{viewing.marks} marks</Tag>}</Space></> : <><Tag color="magenta">{resourceTypes.find(type => type.value === viewing.resource_type)?.label || viewing.resource_type}</Tag><Card size="small" className="moderation-content"><MarkdownViewer content={viewing.content} /></Card></>}</div>}
    </Modal><Modal title="Reject submission" open={Boolean(rejecting)} onCancel={() => setRejecting(null)} onOk={() => rejectForm.submit()} confirmLoading={saving} okText="Reject submission" okButtonProps={{ danger: true }}><Form form={rejectForm} layout="vertical" onFinish={values => review(rejecting, "REJECTED", values.reason)}><Form.Item name="reason" label="Rejection reason (optional)"><Input.TextArea rows={4} placeholder="Tell the contributor what needs to change" /></Form.Item></Form></Modal></section>;
}

export default function Admin({ adminId }) {
  const { selectedSemesterId } = useContext(SemesterContext);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [resources, setResources] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [shortNotes, setShortNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const readOnly =
    appConfig.dataSource.toUpperCase() !== "SUPABASE" || !supabase;
  const reload = () =>
    Promise.all([
      dataService.getSemesters(),
      dataService.getAllSubjects(),
      dataService.getAllUnits(),
      dataService.getAllResources(),
      dataService.getAllQuestions(),
      dataService.getAllShortNotes(),
    ]).then(
      ([semesterRows, subjectRows, unitRows, resourceRows, questionRows, shortNoteRows]) => {
        setSemesters(semesterRows);
        setSubjects(subjectRows);
        setUnits(unitRows);
        setResources(resourceRows);
        setQuestions(questionRows);
        setShortNotes(shortNoteRows);
      },
    );
  useEffect(() => {
    reload()
      .catch(() => message.error("Could not load the admin catalog"))
      .finally(() => setLoading(false));
  }, []);

  const unitOptions = units.map((unit) => {
    const subject = subjects.find((item) => item.id === unit.subject_id);
    return {
      value: unit.id,
      label: `${semesters.find(item => item.id === subject?.semester_id)?.name || "Semester"} / ${subject?.code || ""} - Unit ${unit.unit_number}: ${unit.title}`,
    };
  });
  const subjectOptions = subjects.map((subject) => ({
    value: subject.id,
    label: `${subject.code} - ${subject.name}`,
  }));
  const semesterOptions = semesters.map((semester) => ({
    value: semester.id,
    label: semester.name,
  }));

  const saveSubject = async (values, editing) => {
    const { units: unitRows = [], ...subjectFields } = values;
    let subject;
    if (editing) {
      subject = await supabaseAdminService.update(
        "subjects",
        editing.id,
        subjectFields,
      );
    } else {
      subject = await supabaseAdminService.addSubject(subjectFields);
    }
    const existingUnits = editing
      ? units.filter((unit) => unit.subject_id === editing.id)
      : [];
    const retainedIds = unitRows.map((unit) => unit.id).filter(Boolean);
    for (const oldUnit of existingUnits)
      if (!retainedIds.includes(oldUnit.id))
        await supabaseAdminService.delete("units", oldUnit.id);
    for (const [index, unit] of unitRows.entries()) {
      const topics = normalizeTopics(unit.topics);
      const payload = {
        subject_id: subject.id,
        unit_number: index + 1,
        title: unit.title.trim(),
        description: unit.description?.trim() || "",
        topics,
        display_order: index + 1,
      };
      if (unit.id) await supabaseAdminService.update("units", unit.id, payload);
      else await supabaseAdminService.addUnit(payload);
    }
  };

  const tabs = [
    {
      key: "users",
      label: <span><TeamOutlined /> Users</span>,
      children: <AdminUsers />,
    },
    {
      key: "study-materials",
      label: <span><FileTextOutlined /> Study Materials</span>,
      children: <StudyMaterialsLibrary admin adminId={adminId} selectedSemesterId={selectedSemesterId} />,
    },
    {
      key: "moderation",
      label: <span><CheckOutlined /> Moderation</span>,
      children: <ModerationQueue resources={resources} questions={questions} semesters={semesters} subjects={subjects} units={units} adminId={adminId} reload={reload} />,
    },
    {
      key: "short-notes",
      label: <span><FileTextOutlined /> Unit Short Notes</span>,
      children: <Manager table="unit_short_notes" title="Unit short note" rows={shortNotes} readOnly={readOnly} reload={reload} addMethod="addShortNote" options={{ unit_id: unitOptions }} fields={[{ name: "unit_id", label: "Semester / Subject / Unit", type: "select", source: "unit_id", required: true }, { name: "content", label: "Short note (Markdown)", type: "markdown", required: true }]} columns={[{ name: "unit_id", title: "Unit", render: value => unitOptions.find(option => option.value === value)?.label || value }, { name: "content", title: "Short note", render: value => String(value || "").slice(0, 120) }]} />,
    },
    {
      key: "semester",
      label: (
        <span>
          <BookOutlined /> Semesters
        </span>
      ),
      children: (
        <Manager
          table="semesters"
          title="Semester"
          rows={semesters}
          readOnly={readOnly}
          reload={reload}
          addMethod="addSemester"
          fields={[
            { name: "name", label: "Name", required: true },
            { name: "code", label: "Code" },
            { name: "description", label: "Description", type: "textarea" },
          ]}
          columns={[
            { name: "name", title: "Semester" },
            { name: "code", title: "Code" },
            { name: "description", title: "Description" },
          ]}
        />
      ),
    },
    {
      key: "subject",
      label: (
        <span>
          <ReadOutlined /> Subjects
        </span>
      ),
      children: (
        <Manager
          table="subjects"
          title="Subject"
          rows={subjects}
          readOnly={readOnly}
          reload={reload}
          onSave={saveSubject}
          options={{ semesters: semesterOptions, unitRows: units }}
          defaults={{
            semester_id: selectedSemesterId,
            units: [{ title: "", description: "", topics: [] }],
          }}
          fields={[
            {
              name: "semester_id",
              label: "Semester",
              type: "select",
              source: "semesters",
              className: "subject-semester-field",
              required: true,
            },
            {
              name: "code",
              label: "Subject code",
              className: "subject-half-field",
              required: true,
            },
            {
              name: "name",
              label: "Subject name",
              className: "subject-half-field",
              required: true,
            },
            {
              name: "description",
              label: "Description",
              type: "textarea",
              rows: 2,
              className: "subject-full-field",
            },
            {
              name: "note",
              label: "Home card note",
              type: "textarea",
              rows: 2,
              className: "subject-full-field",
              placeholder:
                "Optional note displayed on this subject's home card",
            },
            { name: "units", label: "Units", type: "units" },
          ]}
          columns={[
            { name: "code", title: "Code" },
            { name: "name", title: "Subject" },
            {
              name: "semester_id",
              title: "Semester",
              render: (id) =>
                semesters.find((row) => row.id === id)?.name || "—",
            },
            { name: "note", title: "Home card note" },
            {
              name: "id",
              title: "Units",
              render: (_, row) =>
                units.filter((unit) => unit.subject_id === row.id).length,
            },
          ]}
        />
      ),
    },
    {
      key: "unit",
      label: (
        <span>
          <BookOutlined /> Units
        </span>
      ),
      children: (
        <Manager
          table="units"
          title="Unit"
          rows={units}
          readOnly={readOnly}
          reload={reload}
          addMethod="addUnit"
          options={{ subjects: subjectOptions }}
          defaults={{ topics: [] }}
          fields={[
            {
              name: "subject_id",
              label: "Subject",
              type: "select",
              source: "subjects",
              required: true,
            },
            {
              name: "unit_number",
              label: "Unit number",
              type: "number",
              min: 1,
              required: true,
            },
            { name: "title", label: "Title", required: true },
            { name: "description", label: "Description", type: "textarea" },
            {
              name: "topics",
              label: "Topics",
              type: "topics",
            },
          ]}
          columns={[
            { name: "unit_number", title: "No." },
            { name: "title", title: "Unit" },
            { name: "topics", title: "Topics" },
            {
              name: "subject_id",
              title: "Subject",
              render: (id) =>
                subjects.find((row) => row.id === id)?.code || "—",
            },
          ]}
        />
      ),
    },
    {
      key: "resource",
      label: (
        <span>
          <FileTextOutlined /> Unit content
        </span>
      ),
      children: (
        <Manager
          table="study_resources"
          title="Unit content"
          rows={resources}
          readOnly={readOnly}
          reload={reload}
          addMethod="addResource"
          options={{ units: unitOptions }}
          fields={[
            {
              name: "unit_id",
              label: "Unit",
              type: "select",
              source: "units",
              required: true,
            },
            {
              name: "resource_type",
              label: "Content type",
              type: "select",
              options: resourceTypes,
              required: true,
            },
            { name: "title", label: "Title", required: true },
            {
              name: "content",
              label: "Content",
              type: "textarea",
              rows: 5,
              required: true,
            },
          ]}
          columns={[
            { name: "title", title: "Title" },
            { name: "resource_type", title: "Type" },
            { name: "status", title: "Status", render: value => <Tag color={value === "APPROVED" ? "green" : value === "REJECTED" ? "red" : "gold"}>{value || "APPROVED"}</Tag> },
            {
              name: "unit_id",
              title: "Unit",
              render: (id) =>
                unitOptions.find((unit) => unit.value === id)?.label || "—",
            },
          ]}
        />
      ),
    },
    {
      key: "question",
      label: (
        <span>
          <ReadOutlined /> Questions
        </span>
      ),
      children: (
        <Manager
          table="questions"
          title="Question"
          rows={questions}
          readOnly={readOnly}
          reload={reload}
          addMethod="addQuestion"
          options={{ units: unitOptions, unitRows: units }}
          fields={[
            {
              name: "unit_id",
              label: "Unit",
              type: "select",
              source: "units",
              required: true,
            },
            { name: "topic", label: "Topic", type: "select", required: true },
            {
              name: "question",
              label: "Question",
              type: "textarea",
              rows: 4,
              required: true,
            },
            {
              name: "answer",
              label: "Answer or solution",
              type: "textarea",
              rows: 4,
            },
            {
              name: "question_type",
              label: "Type",
              type: "select",
              options: questionTypes,
            },
            {
              name: "difficulty",
              label: "Difficulty",
              type: "select",
              options: difficulties,
            },
            { name: "marks", label: "Marks", type: "number", min: 1 },
          ]}
          columns={[
            { name: "question", title: "Question" },
            { name: "topic", title: "Topic" },
            { name: "status", title: "Status", render: value => <Tag color={value === "APPROVED" ? "green" : value === "REJECTED" ? "red" : "gold"}>{value || "APPROVED"}</Tag> },
            { name: "question_type", title: "Type" },
            { name: "marks", title: "Marks" },
          ]}
        />
      ),
    },
  ];

  return (
    <main className="admin-page">
      <div className="admin-heading">
        <div>
          <span className="admin-eyebrow">
            <SettingOutlined /> WORKSPACE
          </span>
          <Typography.Title level={2}>Admin dashboard</Typography.Title>
          <Typography.Paragraph>
            Choose a table to manage. Add opens a form; use each row’s actions
            to edit or delete.
          </Typography.Paragraph>
        </div>
        <div className="admin-mark">
          <BookOutlined />
        </div>
      </div>
      <div className="admin-stats">
        <div className="admin-stat">
          <span>Semesters</span>
          <strong>{semesters.length}</strong>
        </div>
        <div className="admin-stat">
          <span>Subjects</span>
          <strong>{subjects.length}</strong>
        </div>
        <div className="admin-stat">
          <span>Units</span>
          <strong>{units.length}</strong>
        </div>
      </div>
      <Card className="admin-workspace" loading={loading}>
        <Tabs
          className="admin-workspace-tabs"
          defaultActiveKey="moderation"
          items={tabs}
        />
      </Card>
      {readOnly ? (
        <Alert
          className="admin-notice"
          message="Admin records are read-only in JSON mode"
          description="Set  and configure your  keys to create, edit, and delete records."
          type="info"
          showIcon
        />
      ) : (
        <Alert
          className="admin-notice"
          message="Changes save to Supabase"
          description="Removing a semester, subject, or unit also removes related rows."
          type="success"
          showIcon
        />
      )}
    </main>
  );
}
