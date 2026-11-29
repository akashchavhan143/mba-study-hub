import React, { useContext, useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Typography, Card, Tag, Spin, Button, Collapse, Alert, Empty, Select } from 'antd';
import { ArrowLeftOutlined, BookOutlined, ReadOutlined } from '@ant-design/icons';
import { dataService } from '../services/dataService';
import { SemesterContext } from '../context/SemesterContext';

export default function Subject() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { selectedSemesterId } = useContext(SemesterContext);
  const [subject, setSubject] = useState();
  const [allSubjects, setAllSubjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const all = await dataService.getAllSubjects();
        if (alive) setAllSubjects(all);
        const selected = all.find(item => item.id === subjectId);
        const rows = selected ? await dataService.getUnitsBySubject(selected.id) : [];
        if (alive) { setSubject(selected); setUnits(rows); }
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [subjectId]);
  if (loading) return <div className="center"><Spin size="large" /></div>;
  if (!subject) return <Empty className="page-empty" description="Subject not found"><Link to="/"><Button type="primary">Back to subjects</Button></Link></Empty>;
  return <main className="detail-page">
    <div className="detail-toolbar"><Link to="/" className="back-link"><ArrowLeftOutlined /> All subjects</Link><Select className="subject-jump-select" showSearch optionFilterProp="label" value={subject.id} options={allSubjects.filter(item => !selectedSemesterId || item.semester_id === selectedSemesterId).map(item => ({ value: item.id, label: `${item.code} - ${item.name}` }))} onChange={id => navigate(`/subject/${id}`)} aria-label="Switch subject" /></div>
    <section className="detail-hero">
      <div className="detail-icon"><BookOutlined /></div>
      <div className="detail-heading"><Tag color="magenta">{subject.code}</Tag><Typography.Title level={2}>{subject.name}</Typography.Title><Typography.Paragraph>{subject.description}</Typography.Paragraph></div>
      <div className="detail-count"><ReadOutlined /><strong>{units.length}</strong><span>Units</span></div>
    </section>
    <div className="detail-section-head"><div><Typography.Title level={3}>Syllabus outline</Typography.Title><Typography.Text type="secondary">Select a unit to open its topic overview.</Typography.Text></div><span>{units.length} units</span></div>
    {units.length ? <div className="unit-grid">{units.map((unit, index) => <Card className="unit-card" key={unit.id}>
      <div className="unit-card-head"><span className="unit-index">{String(unit.unit_number || index + 1).padStart(2, '0')}</span><div><Typography.Text className="unit-label">UNIT {unit.unit_number || index + 1}</Typography.Text><Typography.Title level={5}>{unit.title}</Typography.Title></div></div>
      <Collapse ghost size="small" items={[{ key: unit.id, label: 'Quick topic overview', children: unit.topics?.length ? <ul className="topic-list">{unit.topics.map((topic, topicIndex) => <li key={`${topicIndex}-${topic}`}>{topic}</li>)}</ul> : <Typography.Text type="secondary">Topic details will be added soon.</Typography.Text> }]} />
      <Link className="unit-detail-link" to={`/unit/${unit.id}`}>Open unit details <ReadOutlined /></Link>
    </Card>)}</div> : <Empty description="No units have been added yet." />}
    <Alert className="detail-info" message="Study resources" description="Notes, solved examples and practice questions will appear here as they are added." type="info" showIcon />
  </main>;
}
