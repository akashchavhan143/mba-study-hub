import React, { useEffect, useRef, useState } from "react";
import { Button, Select, Space, message } from "antd";
import {
  SoundOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { marked } from "marked";

// Convert Markdown into readable text
const markdownToSpeech = (markdown = "") => {
  const tokens = marked.lexer(markdown);

  const cleanInline = (text = "") =>
    text
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "and")
      .replace(/&lt;/g, "less than")
      .replace(/&gt;/g, "greater than")
      .replace(/&quot;/g, "")
      .replace(/&#39;/g, "")
      .replace(/[*_~`#]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const convertTokens = (items) => {
    return items
      .map((token) => {
        switch (token.type) {
          case "heading":
            return `${cleanInline(token.text)}.`;

          case "paragraph":
          case "text":
            return `${cleanInline(token.text)}.`;

          case "blockquote":
            return convertTokens(token.tokens || []);

          case "list":
            return (token.items || [])
              .map((item) => cleanInline(item.text))
              .filter(Boolean)
              .join(". ");

          case "table": {
            const headers = (token.header || []).map((cell) =>
              cleanInline(cell.text),
            );

            return (token.rows || [])
              .map((row) =>
                row
                  .map(
                    (cell, index) =>
                      `${headers[index] || "Detail"}: ${cleanInline(cell.text)}`,
                  )
                  .join(". "),
              )
              .join(". ");
          }

          // Do not read Mermaid diagrams or code blocks
          case "code":
          case "html":
          case "hr":
          case "space":
            return "";

          default:
            return token.tokens
              ? convertTokens(token.tokens)
              : cleanInline(token.text || "");
        }
      })
      .filter(Boolean)
      .join(". ");
  };

  return convertTokens(tokens)
    .replace(/[📘🏢🧾📚💰💵👥🧩📏⚖️🇮🇳📒🖥️✍️🧮📂⭐🧠🔁🗂️📈🏦🔍]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/([.!?])\s*\1+/g, "$1")
    .trim();
};

// Split long notes into smaller speech chunks
const splitIntoChunks = (text, maxLength = 220) => {
  const sentences = text.match(/[^.!?।]+[.!?।]?/g) || [];
  const chunks = [];
  let current = "";

  sentences.forEach((sentence) => {
    const part = sentence.trim();

    if (!part) return;

    if ((current + " " + part).length > maxLength && current) {
      chunks.push(current.trim());
      current = part;
    } else {
      current += " " + part;
    }
  });

  if (current.trim()) chunks.push(current.trim());

  return chunks;
};

const TextToSpeech = ({ title = "", content = "" }) => {
  const [language, setLanguage] = useState("en-IN");
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const chunksRef = useRef([]);
  const indexRef = useRef(0);
  const languageRef = useRef(language);
  const activeRef = useRef(false);

  const stopReading = () => {
    activeRef.current = false;
    window.speechSynthesis.cancel();
    chunksRef.current = [];
    indexRef.current = 0;
    setSpeaking(false);
    setPaused(false);
  };

  const speakNext = () => {
    if (!activeRef.current) return;

    if (indexRef.current >= chunksRef.current.length) {
      stopReading();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(
      chunksRef.current[indexRef.current],
    );

    utterance.lang = languageRef.current;
    utterance.rate = 0.9;
    utterance.pitch = 1;

    utterance.onend = () => {
      if (!activeRef.current) return;

      indexRef.current += 1;
      speakNext();
    };

    utterance.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") {
        return;
      }

      stopReading();
      message.error("Unable to read this note.");
    };

    window.speechSynthesis.speak(utterance);
  };

  const startReading = () => {
    if (!("speechSynthesis" in window)) {
      message.error("Your browser does not support voice reading.");
      return;
    }

    stopReading();

    const plainText = markdownToSpeech(`${title}\n${content}`);

    if (!plainText) {
      message.warning("No readable text found.");
      return;
    }

    chunksRef.current = splitIntoChunks(plainText);
    indexRef.current = 0;
    activeRef.current = true;

    setSpeaking(true);
    setPaused(false);

    speakNext();
  };

  const pauseReading = () => {
    window.speechSynthesis.pause();
    setPaused(true);
  };

  const resumeReading = () => {
    window.speechSynthesis.resume();
    setPaused(false);
  };

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      window.speechSynthesis?.cancel();
    };
  }, []);
  return (
    <div className="voice-widget">
      <div className={`voice-actions ${menuOpen ? "open" : ""}`}>
        <Button
          className="voice-action-btn"
          shape="circle"
          icon={<SoundOutlined />}
          title="Listen"
          onClick={() => {
            startReading();
            setMenuOpen(false);
          }}
        />

        {speaking && (
          <>
            <Button
              className="voice-action-btn"
              shape="circle"
              icon={paused ? <PlayCircleOutlined /> : <PauseOutlined />}
              title={paused ? "Resume" : "Pause"}
              onClick={paused ? resumeReading : pauseReading}
            />

            <Button
              className="voice-action-btn"
              danger
              shape="circle"
              icon={<StopOutlined />}
              title="Stop"
              onClick={() => {
                stopReading();
                setMenuOpen(false);
              }}
            />
          </>
        )}
      </div>
      <div className="voice-main-wrapper">
        <div className={`voice-language-popup ${menuOpen ? "visible" : ""}`}>
          <Select
            value={language}
            onChange={(value) => {
              stopReading();
              setLanguage(value);
            }}
            options={[
              { label: "English (India)", value: "en-IN" },
              { label: "English (US)", value: "en-US" },
              { label: "Hindi", value: "hi-IN" },
              { label: "Marathi", value: "mr-IN" },
            ]}
          />
        </div>

        <Button
          className={`voice-main-btn ${speaking && !paused ? "is-speaking" : ""}`}
          shape="circle"
          icon={speaking && !paused ? <SoundOutlined /> : <SoundOutlined />}
          onClick={() => setMenuOpen(!menuOpen)}
          title="Voice controls"
        />
      </div>
    </div>
  );
};

export default TextToSpeech;
