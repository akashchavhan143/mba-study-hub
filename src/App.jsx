import React, { useEffect, useState } from "react";
import {
  Layout,
  Button,
  Select,
  ConfigProvider,
  theme as antdTheme,
} from "antd";
import {
  BookOutlined,
  DownloadOutlined,
  HomeOutlined,
  InfoCircleOutlined,
  AppstoreOutlined,
  MoonOutlined,
  SunOutlined,
  SettingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Semester from "./pages/Semester";
import Subject from "./pages/Subject";
import Admin from "./pages/Admin";
import UnitDetails from "./pages/UnitDetails";
import Numericals from "./pages/Numericals";
import About from "./pages/About";
import { dataService } from "./services/dataService";
import { SemesterContext } from "./context/SemesterContext";
import { supabase } from "./lib/supabaseClient";
import Auth from "./pages/Auth";
import { appConfig } from "./config/appConfig";

const { Header, Content } = Layout;
export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState(
    () => localStorage.getItem("mba-semester") || "sem1",
  );
  const [dark, setDark] = useState(
    () => localStorage.getItem("mba-theme") === "dark",
  );
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setAuthLoading(false); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    Promise.all([dataService.getSemesters(), dataService.getAllSubjects()])
      .then(([semesterRows, subjectRows]) => {
        setSemesters(semesterRows);
        setSubjects(subjectRows);
      })
      .catch(() => {
        setSemesters([]);
        setSubjects([]);
      });
  }, []);
  useEffect(() => {
    localStorage.setItem("mba-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (!semesters.length) return;
    const routeSemesterId = location.pathname.match(/\/semester\/([^/]+)/)?.[1];
    const routeSubjectId = location.pathname.match(/\/subject\/([^/]+)/)?.[1];
    const routeSubject = subjects.find(
      (subject) => subject.id === routeSubjectId,
    );
    const routedId = routeSemesterId || routeSubject?.semester_id;
    const nextId =
      routedId ||
      (semesters.some((semester) => semester.id === selectedSemesterId)
        ? selectedSemesterId
        : semesters[0].id);
    if (nextId !== selectedSemesterId) setSelectedSemesterId(nextId);
    localStorage.setItem("mba-semester", nextId);
  }, [location.pathname, semesters, subjects]);
  const active = location.pathname.startsWith("/subject") || location.pathname.startsWith("/semester")
    ? "subjects"
    : location.pathname.startsWith("/numericals")
      ? "resources"
        : location.pathname.startsWith("/about")
          ? "about"
          : location.pathname.startsWith("/admin")
            ? "admin"
            : "home";
  const changeSemester = (id) => {
    setSelectedSemesterId(id);
    localStorage.setItem("mba-semester", id);
    if (location.pathname.startsWith("/semester")) navigate(`/semester/${id}`);
    else if (location.pathname.startsWith("/subject")) {
      const nextSubject = subjects.find(
        (subject) => subject.semester_id === id,
      );
      navigate(nextSubject ? `/subject/${nextSubject.id}` : `/semester/${id}`);
    } else if (location.pathname.startsWith("/unit")) {
      const nextSubject = subjects.find((subject) => subject.semester_id === id);
      navigate(nextSubject ? `/subject/${nextSubject.id}` : `/semester/${id}`);
    }
  };
  return (
    <ConfigProvider
      theme={{
        algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: "#e81760",
          borderRadius: 10,
          fontFamily: "Inter, Arial, sans-serif",
        },
      }}
    >
      <Layout className={`app-layout ${dark ? "theme-dark" : "theme-light"}`}>
        <Header className="topbar">
          <Link to="/" className="brand">
            <span className="brand-mark">
              <BookOutlined />
            </span>
            <b>MBA Study Hub</b>
          </Link>
          <span className="brand-divider" />
          <span className="topbar-caption">
            MBA Semester - Subjects, Syllabus &amp; Study Resources
          </span>
          <nav className="main-nav">
            <Link className={active === "home" ? "active" : ""} to="/">
              <HomeOutlined /> Home
            </Link>
            <Link
              className={active === "subjects" ? "active" : ""}
              to="/#subjects"
            >
              <AppstoreOutlined /> Subjects
            </Link>
            <Link className={active === "resources" ? "active" : ""} to="/numericals">
              <DownloadOutlined /> Resources
            </Link>
            <Link className={active === "about" ? "active" : ""} to="/about">
              <InfoCircleOutlined /> About
            </Link>
            {session && <Link className={active === "admin" ? "active" : ""} to="/admin"><SettingOutlined /> Admin</Link>}
            {session ? <button className="nav-auth-button" onClick={() => supabase?.auth.signOut()}><UserOutlined /> Sign out</button> : appConfig.showLoginRegister && <Link className={location.pathname === "/auth" ? "active" : ""} to="/auth"><UserOutlined /> Login / Register</Link>}
          </nav>
          <Select
            className="semester-switcher"
            value={
              semesters.some((s) => s.id === selectedSemesterId)
                ? selectedSemesterId
                : undefined
            }
            options={semesters.map((s) => ({ value: s.id, label: s.name }))}
            onChange={changeSemester}
            aria-label="Switch semester"
          />
          <Button
            className="theme-toggle"
            icon={dark ? <SunOutlined /> : <MoonOutlined />}
            onClick={() => setDark((v) => !v)}
            aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
          >
            {dark ? "Light" : "Dark"}
          </Button>
        </Header>
        <SemesterContext.Provider
          value={{
            selectedSemesterId,
            setSelectedSemesterId: (id) => {
              setSelectedSemesterId(id);
              localStorage.setItem("mba-semester", id);
            },
            semesters,
          }}
        >
          <Content className="content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/semester/:semesterId" element={<Semester />} />
              <Route path="/subject/:subjectId" element={<Subject />} />
              <Route path="/unit/:unitId" element={<UnitDetails />} />
              <Route path="/numericals" element={<Numericals />} />
              <Route path="/about" element={<About />} />
              <Route path="/auth" element={<Auth session={session} supabaseReady={Boolean(supabase)} />} />
              <Route path="/admin" element={authLoading ? <div className="center">Checking sign-in…</div> : session ? <Admin /> : <Auth redirectToAdmin supabaseReady={Boolean(supabase)} />} />
            </Routes>
          </Content>
        </SemesterContext.Provider>
      </Layout>
    </ConfigProvider>
  );
}
