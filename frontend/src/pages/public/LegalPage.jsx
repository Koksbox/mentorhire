import { Link, Navigate, useParams } from "react-router-dom";
import BrandMark from "../../components/BrandMark";
import SiteFooter from "../../components/SiteFooter";
import consent from "../../legal/consent.md?raw";
import privacy from "../../legal/privacy.md?raw";
import rkn from "../../legal/rkn.md?raw";
import terms from "../../legal/terms.md?raw";

const DOCS = {
  privacy: privacy,
  consent: consent,
  terms: terms,
  rkn: rkn,
};

function renderInline(text, keyPrefix) {
  const chunks = text.split(/(\*\*[^*]+\*\*|https?:\/\/\S+)/g).filter(Boolean);
  return chunks.map((chunk, index) => {
    const key = `${keyPrefix}-${index}`;
    if (chunk.startsWith("**") && chunk.endsWith("**")) {
      return <strong key={key}>{chunk.slice(2, -2)}</strong>;
    }
    if (chunk.startsWith("http://") || chunk.startsWith("https://")) {
      return (
        <a key={key} href={chunk} target="_blank" rel="noreferrer">
          {chunk}
        </a>
      );
    }
    return <span key={key}>{chunk}</span>;
  });
}

function blocksFromMarkdown(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = null;

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push({ type: "p", text: paragraph.join(" ") });
    paragraph = [];
  }

  function flushList() {
    if (!list) return;
    blocks.push({ type: "ul", items: list });
    list = null;
  }

  lines.forEach((line) => {
    if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
      return;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
      return;
    }
    if (line.startsWith("- ")) {
      flushParagraph();
      list = list || [];
      list.push(line.slice(2).trim());
      return;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      return;
    }
    flushList();
    paragraph.push(line.trim());
  });
  flushParagraph();
  flushList();
  return blocks;
}

export default function LegalPage() {
  const { slug } = useParams();
  const source = DOCS[slug];
  if (!source) return <Navigate to="/404" replace />;

  const blocks = blocksFromMarkdown(source);

  return (
    <div className="public-page">
      <header className="public-bar">
        <Link to="/" className="public-logo">
          <BrandMark />
        </Link>
        <Link className="btn ghost" to="/">
          На главную
        </Link>
      </header>
      <article className="legal-doc">
        {blocks.map((block, index) => {
          if (block.type === "h1") return <h1 key={index}>{block.text}</h1>;
          if (block.type === "h2") return <h2 key={index}>{block.text}</h2>;
          if (block.type === "ul") {
            return (
              <ul key={index}>
                {block.items.map((item) => (
                  <li key={item}>{renderInline(item, item)}</li>
                ))}
              </ul>
            );
          }
          return <p key={index}>{renderInline(block.text, String(index))}</p>;
        })}
      </article>
      <SiteFooter />
    </div>
  );
}
