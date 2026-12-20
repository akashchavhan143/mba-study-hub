import React, { useContext, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Empty,
  List,
  Spin,
  Tabs,
  Tag,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  BookOutlined,
  CalculatorOutlined,
  FileTextOutlined,
  QuestionCircleOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import { dataService } from "../services/dataService";
import { SemesterContext } from "../context/SemesterContext";
import MarkdownViewer from "../components/MarkdownViewer";
import TextToSpeech from "../components/TextToSpeech";
export default function UnitDetails() {
  const { unitId } = useParams();
  const { setSelectedSemesterId } = useContext(SemesterContext);
  const [unit, setUnit] = useState(null);
  const [topics, setTopics] = useState([]);
  const [resources, setResources] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [shortNote, setShortNote] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      dataService.getUnitById(unitId),
      dataService.getResourcesByUnit(unitId).catch(() => []),
      dataService.getQuestionsByUnit(unitId).catch(() => []),
      dataService.getAllSubjects(),
      dataService.getShortNoteByUnit(unitId).catch(() => null),
    ])
      .then(([unitRow, resourceRows, questionRows, subjects, note]) => {
        const subject = subjects.find(
          (item) => item.id === unitRow?.subject_id,
        );
        if (alive && subject) setSelectedSemesterId(subject.semester_id);
        if (alive) {
          setUnit(unitRow);
          setTopics(Array.isArray(unitRow?.topics) ? unitRow.topics : []);
          setResources(resourceRows);
          setQuestions(questionRows);
          setShortNote(note);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [unitId]);
  const handleBackeClick = () => {
    window.history.back();
  };
  if (loading)
    return (
      <div className="center">
        <Spin size="large" />
      </div>
    );
  if (!unit)
    return (
      <Empty className="page-empty" description="Unit not found">
        <Link to="/">
          <Button type="primary">Back to subjects</Button>
        </Link>
      </Empty>
    );
  const byType = (type) =>
    resources.filter((resource) => resource.resource_type === type);
  const contentList = (rows) =>
    rows.length ? (
      <List
        className="resource-list"
        dataSource={rows}
        renderItem={(item) => (
          <List.Item>
            <Card size="small" className="resource-card">
              <Typography.Title level={5}>{item.title}</Typography.Title>
              <Typography.Paragraph>{item.content}</Typography.Paragraph>
            </Card>
          </List.Item>
        )}
      />
    ) : (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No material added yet"
      />
    );
  const tabs = [
    {
      key: "topics",
      label: (
        <span>
          <ReadOutlined /> Topics
        </span>
      ),
      children: topics.length ? (
        <List
          className="unit-topic-list"
          dataSource={topics}
          renderItem={(topic, index) => (
            <List.Item>
              <span className="topic-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <strong>{topic}</strong>
              </div>
            </List.Item>
          )}
        />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No topics added yet"
        />
      ),
    },
    {
      key: "short-note",
      label: (
        <span>
          <FileTextOutlined /> Short Notes
        </span>
      ),
      children: shortNote?.content ? (
        <Card size="small" className="unit-short-note">
          <MarkdownViewer content={shortNote.content} />{" "}
          <TextToSpeech title={shortNote.title} content={shortNote.content} />
        </Card>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No short note added yet"
        />
      ),
    },
    {
      key: "notes",
      label: (
        <span>
          <FileTextOutlined /> Notes
        </span>
      ),
      children: contentList(byType("NOTE")),
    },
    {
      key: "formulas",
      label: (
        <span>
          <CalculatorOutlined /> Formulas
        </span>
      ),
      children: contentList(byType("FORMULA")),
    },
    {
      key: "examples",
      label: (
        <span>
          <BookOutlined /> Examples
        </span>
      ),
      children: contentList(byType("EXAMPLE")),
    },
    {
      key: "questions",
      label: (
        <span>
          <QuestionCircleOutlined /> Questions
        </span>
      ),
      children: questions.length ? (
        <List
          className="resource-list"
          dataSource={questions}
          renderItem={(item) => (
            <List.Item>
              <Card size="small" className="resource-card">
                <Typography.Text strong>{item.question}</Typography.Text>
                {item.answer && (
                  <Typography.Paragraph type="secondary">
                    {item.answer}
                  </Typography.Paragraph>
                )}
                {item.marks && <Tag>{item.marks} marks</Tag>}
              </Card>
            </List.Item>
          )}
        />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No questions added yet"
        />
      ),
    },
  ];
  return (
    <main className="detail-page unit-detail-page">
      <Link className="back-link" onClick={handleBackeClick}>
        <ArrowLeftOutlined /> Back
      </Link>
      <section className="detail-hero">
        <div className="detail-icon">
          <BookOutlined />
        </div>
        <div className="detail-heading">
          <Tag color="magenta">UNIT {unit.unit_number}</Tag>
          <Typography.Title level={2}>{unit.title}</Typography.Title>
          <Typography.Paragraph>{unit.description}</Typography.Paragraph>
        </div>
        <Link
          to={`/numericals?unit=${unit.id}`}
          className="numericals-shortcut"
        >
          <CalculatorOutlined /> Solved Numericals
        </Link>
      </section>
      <Card className="unit-content-card">
        <Tabs defaultActiveKey="topics" items={tabs} />
      </Card>
      <Alert
        className="detail-info"
        message="Keep studying"
        description="Use the topic and resource tabs to review this unit's notes, formulas, worked examples and practice questions."
        type="info"
        showIcon
      />
    </main>
  );
}
