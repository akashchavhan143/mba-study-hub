import React, { useContext, useEffect, useMemo, useState } from "react";
import { Button, Input, notification, Spin } from "antd";
import { Link } from "react-router-dom";
import {
  ArrowRightOutlined,
  BarChartOutlined,
  BookOutlined,
  CalculatorOutlined,
  CommentOutlined,
  LaptopOutlined,
  NotificationOutlined,
  SearchOutlined,
  SettingOutlined,
  TeamOutlined,
  ToolOutlined,
  ApartmentOutlined,
  InfoCircleOutlined,
  ReadOutlined,
  LineChartOutlined,
  AccountBookOutlined,
} from "@ant-design/icons";
import { dataService } from "../services/dataService";
import { SemesterContext } from "../context/SemesterContext";

const icons = [
  CalculatorOutlined,
  TeamOutlined,
  BarChartOutlined,
  NotificationOutlined,
  LaptopOutlined,
  ApartmentOutlined,
  SettingOutlined,
  ReadOutlined,
  CommentOutlined,
  LaptopOutlined,
  ToolOutlined,
];
export default function Dashboard() {
  const { selectedSemesterId, semesters: appSemesters } =
    useContext(SemesterContext);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [unitsBySubject, setUnitsBySubject] = useState({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const [semesterList, subjectList] = await Promise.all([
          dataService.getSemesters(),
          dataService.getAllSubjects(),
        ]);
        setSemesters(semesterList);
        setSubjects(subjectList);
        const pairs = await Promise.all(
          subjectList.map(async (s) => [
            s.id,
            await dataService.getUnitsBySubject(s.id),
          ]),
        );
        setUnitsBySubject(Object.fromEntries(pairs));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const currentSemester =
    appSemesters.find((semester) => semester.id === selectedSemesterId) ||
    semesters.find((semester) => semester.id === selectedSemesterId);
  const semesterSubjects = subjects.filter(
    (subject) =>
      !selectedSemesterId || subject.semester_id === selectedSemesterId,
  );
  const filtered = useMemo(
    () =>
      semesterSubjects.filter((s) => {
        const units = unitsBySubject[s.id] || [];
        return `${s.name} ${s.code} ${s.note || ""} ${units.map((u) => u.title).join(" ")}`
          .toLowerCase()
          .includes(q.toLowerCase());
      }),
    [semesterSubjects, unitsBySubject, q],
  );
  const unitCount = semesterSubjects.reduce(
    (total, subject) => total + (unitsBySubject[subject.id] || []).length,
    0,
  );

  if (loading)
    return (
      <div className="center">
        <Spin size="large" />
      </div>
    );
  return (
    <main className="study-page">
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-kicker">
            {currentSemester?.name || "MBA Study Hub"}
          </span>
          <h1>MBA Syllabus &amp; Study Portal</h1>
          <p>
            Complete subject-wise syllabus, unit details and study resources
            <br className="desktop-break" /> for your MBA studies.
          </p>
          <div className="hero-pills">
            <span>
              <BookOutlined /> {semesterSubjects.length} Subjects
            </span>
            <span>
              <ReadOutlined /> {unitCount} Units
            </span>
            <span>
              <LineChartOutlined /> Numerical Practice
            </span>
          </div>
        </div>
        <div className="hero-scene" aria-hidden="true">
          <div className="mug">MBA</div>
          <div className="book-stack">
            <b>Accounting</b>
            <b>Marketing</b>
            <b>Analytics</b>
            <b>Management</b>
          </div>
          <div className="pens">
            âœŽ
            <br />
            âœŽ
            <br />
            âœŽ
          </div>
        </div>
      </section>
      <div className="section-head">
        <div>
          <h2>Subjects &amp; Syllabus</h2>
          <span className="heading-underline" />
        </div>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search subject, unit or topic..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="subject-search"
        />
      </div>
      <section id="subjects" className="subject-grid">
        {filtered.map((s) => {
          const subjectIndex = semesterSubjects.indexOf(s);
          const Icon = icons[subjectIndex] || BookOutlined;
          const units = unitsBySubject[s.id] || [];
          const humanRights = /human rights|esg/i.test(s.name);
          return (
            <article
              className={`subject-card ${humanRights ? "wide-card" : ""}`}
              key={s.id}
            >
              <div className="card-heading">
                <div className="subject-icon">
                  <Icon />
                </div>
                <div className="subject-titles">
                  <strong>{s.code === "HR" ? "Human Rights" : s.code}</strong>
                  <span>
                    {s.code === "HR" ? "ESG â€“ Social Responsibility" : s.name}
                  </span>
                </div>
                <b className="subject-number">{subjectIndex + 1}</b>
              </div>
              <ul className="unit-list">
                {units.slice(0, humanRights ? 4 : 5).map((u, i) => (
                  <li key={u.id}>
                    <b>
                      {humanRights ? "" : `Unit ${u.unit_number || i + 1}: `}
                    </b>
                    {u.title
                      .replace(/^Unit\s*\d+:\s*/i, "")
                      .replace(/ and /g, " & ")
                      .replace("Marketing Mix", "Marketing Mix (7Ps)")}
                  </li>
                ))}
              </ul>
              {!humanRights && s.note && (
                <div className="numerical-note">
                  <BookOutlined />
                  <span>
                    {s.note.includes(":") ? (
                      <>
                        <b>{s.note.slice(0, s.note.indexOf(":") + 1)}</b>
                        {s.note.slice(s.note.indexOf(":") + 1)}
                      </>
                    ) : (
                      s.note
                    )}
                  </span>
                </div>
              )}
              <Link className="details-link" to={`/subject/${s.id}`}>
                <Button type="primary" size="small">
                  View Details <ArrowRightOutlined />
                </Button>
              </Link>
              {humanRights && s.note && (
                <aside className="human-note">
                  <b>
                    <InfoCircleOutlined /> Note
                  </b>
                  <p>{s.note}</p>
                </aside>
              )}
            </article>
          );
        })}
        {!filtered.length && (
          <div className="empty-state">
            No subjects found. Try another search.
          </div>
        )}
      </section>
      <footer className="study-footer">
        <div className="footer-brand">
          {/* MBA RELATED ICON */}
          <ReadOutlined />
          MBA Study Hub
        </div>
        <div className="footer-links">
          MBA Semester-Study Material <i /> Syllabus <i /> Practice <i /> Notes
        </div>
        <div className="footer-promise">
          <BookOutlined /> A Complete Learning Resource for MBA Students
        </div>
      </footer>
    </main>
  );
}
