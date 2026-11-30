import React from "react";
import { Link } from "react-router-dom";
import { Button, Card, Typography } from "antd";
import {
  ArrowRightOutlined,
  BookOutlined,
  CalculatorOutlined,
  FacebookOutlined,
  GithubOutlined,
  GlobalOutlined,
  InstagramOutlined,
  LinkOutlined,
  LinkedinOutlined,
  MailOutlined,
  PhoneOutlined,
  ReadOutlined,
  TeamOutlined,
  YoutubeOutlined,
} from "@ant-design/icons";
import profile from "../data/profile.json";

const socialIcons = {
  LinkedIn: <LinkedinOutlined />,
  Instagram: <InstagramOutlined />,
  GitHub: <GithubOutlined />,
  Facebook: <FacebookOutlined />,
  Phone: <PhoneOutlined />,
  YouTube: <YoutubeOutlined />,
  Website: <GlobalOutlined />,
  Email: <MailOutlined />,
};

const features = [
  {
    icon: <ReadOutlined />,
    title: "Clear syllabus",
    text: "Browse subjects and unit outlines from the semester selector.",
  },
  {
    icon: <BookOutlined />,
    title: "Study resources",
    text: "Review topics, notes, formulas, examples and questions in one place.",
  },
  {
    icon: <CalculatorOutlined />,
    title: "Numerical practice",
    text: "Find solved numerical problems and calculation focused practice.",
  },
  {
    icon: <TeamOutlined />,
    title: "Built for MBA students",
    text: "A focused study hub for organizing semester learning and exam preparation.",
  },
];

export default function About() {
  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-emblem">
          <BookOutlined />
        </div>
        <span className="admin-eyebrow">ABOUT THE PLATFORM</span>
        <Typography.Title level={1}>MBA Study Hub</Typography.Title>
        <Typography.Paragraph>
          A single place to explore your MBA syllabus, study by unit, and find
          the resources you need to prepare with confidence.
        </Typography.Paragraph>
        <Link to="/">
          <Button type="primary" icon={<ArrowRightOutlined />}>
            Explore subjects
          </Button>
        </Link>
      </section>
      <section className="about-feature-grid">
        {features.map((feature) => (
          <Card key={feature.title} className="about-feature">
            <div className="about-feature-icon">{feature.icon}</div>
            <Typography.Title level={4}>{feature.title}</Typography.Title>
            <Typography.Paragraph>{feature.text}</Typography.Paragraph>
          </Card>
        ))}
      </section>

      <Card className="about-note">
        <Typography.Title level={3}>How the hub is organized</Typography.Title>
        <Typography.Paragraph>
          Choose a semester in the global navigation, open a subject, then
          select a unit to view its topics and learning material. Admins can add
          semesters, subjects, and unit resources when Supabase is configured.
        </Typography.Paragraph>
      </Card>
      <section className="about-profile-section">
        <div className="about-profile-photo">
          <img src={profile.photo} alt={`${profile.name} profile`} />
        </div>
        <div className="about-profile-copy">
          <span className="admin-eyebrow">ABOUT ME</span>
          <Typography.Title level={2}>{profile.name}</Typography.Title>
          <Typography.Paragraph className="about-education">
            {profile.education}
          </Typography.Paragraph>
          <Typography.Paragraph className="about-profile-intro">
            {profile.bio}
          </Typography.Paragraph>
          <div className="about-social-links">
            {profile.socialLinks.map((link) => (
              <a
                key={link.platform}
                href={link.url || undefined}
                target={
                  link.url && !link.url.startsWith("mailto:")
                    ? "_blank"
                    : undefined
                }
                rel={
                  link.url && !link.url.startsWith("mailto:")
                    ? "noreferrer"
                    : undefined
                }
                className={!link.url ? "is-placeholder" : ""}
                aria-label={
                  link.url ? link.platform : `${link.platform} link placeholder`
                }
              >
                <span className="about-social-icon">
                  {socialIcons[link.platform] || <LinkOutlined />}
                </span>
                <span>
                  <strong>{link.platform}</strong>
                  <small>{link.url || "Add profile link"}</small>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
