import React, { useContext, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Button, Card, Empty, Spin, Tag, Typography } from 'antd';
import { ArrowRightOutlined, CalculatorOutlined } from '@ant-design/icons';
import { dataService } from '../services/dataService';
import { SemesterContext } from '../context/SemesterContext';
import MarkdownViewer from '../components/MarkdownViewer';

export default function Numericals() {
  const { selectedSemesterId } = useContext(SemesterContext);
  const [searchParams] = useSearchParams();
  const unitFilter = searchParams.get('unit');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const [subjects, units] = await Promise.all([dataService.getAllSubjects(), dataService.getAllUnits()]);
      const eligible = units.filter(unit => (!unitFilter || unit.id === unitFilter) && subjects.some(subject => subject.id === unit.subject_id && subject.semester_id === selectedSemesterId));
      const rows = await Promise.all(eligible.map(async unit => ({ unit, resources: (await dataService.getResourcesByUnit(unit.id).catch(() => [])).filter(resource => resource.resource_type === 'NUMERICAL') })));
      if (alive) setItems(rows.filter(row => row.resources.length));
    })().finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [selectedSemesterId, unitFilter]);
  if (loading) return <div className="center"><Spin size="large" /></div>;
  return <main className="detail-page numericals-page">
    <div className="resource-page-heading"><div className="detail-icon"><CalculatorOutlined /></div><div><Typography.Title level={2}>Solved Numericals</Typography.Title><Typography.Paragraph>Worked problems and calculation practice for the selected semester.</Typography.Paragraph></div></div>
    {items.length ? <div className="numerical-grid">{items.flatMap(({ unit, resources }) => resources.map(resource => <Card className="numerical-card" key={resource.id}><Tag>Unit {unit.unit_number}</Tag><Typography.Title level={4}>{resource.title}</Typography.Title>{resource.content?.trim() && <MarkdownViewer content={resource.content} className="numerical-content" />}<Link to={`/unit/${unit.id}`}><Button type="link">Open unit <ArrowRightOutlined /></Button></Link></Card>))}</div> : <Empty className="numericals-empty" image={Empty.PRESENTED_IMAGE_SIMPLE} description={unitFilter ? 'No solved numericals have been added for this unit yet.' : 'Solved numericals will appear here as they are added by the admin.'}><Link to="/admin"><Button type="primary">Open Admin</Button></Link></Empty>}
  </main>;
}
