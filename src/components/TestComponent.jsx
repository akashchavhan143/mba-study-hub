import Markdown from "react-markdown";
import MarkdownViewer from "./MarkdownViewer";

const TestComponent = () => {
  let markdownContent = "# Sample Markdown Content This is a **test** of the MarkdownViewer component."
  return (
    <div>
      <h3>This is a simple test component.</h3>
      <MarkdownViewer content={markdownContent} />
    </div>
  );
};

export default TestComponent;
