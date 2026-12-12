import { Marked } from "marked";
import { Transformer } from "markmap-lib";
import markedKatex from "marked-katex-extension";

import { handleMermaid, handleMarkmap, handleChart, handleSvg, handleCanvas } from "./code-blocks.mjs";

export function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textToId(text) {
  return text
    .replace(/<[^>]+>/g, "")
    .normalize("NFKC")
    .trim()
    .replace(/[^\p{Letter}\p{Number}\p{Mark}\p{Script=Han}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    || "section";
}

function makeSlug(text, usedIds) {
  const base = textToId(text);
  if (!usedIds.has(base)) {
    usedIds.add(base);
    return base;
  }
  let i = 2;
  while (usedIds.has(`${base}-${i}`)) i += 1;
  const slug = `${base}-${i}`;
  usedIds.add(slug);
  return slug;
}

function extractTokenText(tokens) {
  return tokens
    .map((token) => {
      if (typeof token !== "object" || token === null) return "";
      if ("tokens" in token && Array.isArray(token.tokens)) {
        return extractTokenText(token.tokens);
      }
      if ("text" in token && typeof token.text === "string") {
        return token.text;
      }
      if ("raw" in token && typeof token.raw === "string") {
        return token.raw;
      }
      return "";
    })
    .join("");
}

const QUESTION_MARKER_RE = /(?:【(?:例题|题目|练习|真题|考题)】|(?<![^\n])\*\*(?:【)?(?:例题|题目|练习|真题|考题)(?:】)?\*\*)/;
const OPTION_LINE_RE = /^[A-D][.．、)\s]/;
const ANSWER_LINE_RE = /(?:正确答案[：:]\s*[A-D]|答案[：:]\s*[A-D]|选\s*[A-D])/;
const DETAILS_OPEN_RE = /<details[\s>]/;
const EXAM_QUESTION_RE = /data-exam-question/;

function autoWrapQuestions(html) {
  if (EXAM_QUESTION_RE.test(html)) return html;
  if (!QUESTION_MARKER_RE.test(html) && !OPTION_LINE_RE.test(html)) return html;

  const lines = html.split("\n");
  const result = [];
  let inQuestion = false;
  let questionLines = [];
  let foundOptions = false;

  function flushQuestion() {
    if (inQuestion && questionLines.length > 0) {
      const answerIdx = questionLines.findIndex((line) => ANSWER_LINE_RE.test(line.trim()) || DETAILS_OPEN_RE.test(line));
      let body;
      if (answerIdx > 0) {
        const questionPart = questionLines.slice(0, answerIdx).join("\n");
        const answerPart = questionLines.slice(answerIdx).join("\n");
        const insideDetails = DETAILS_OPEN_RE.test(answerPart);
        if (insideDetails) {
          body = `${questionPart}\n${answerPart}`;
        } else {
          body = `${questionPart}\n<details>\n<summary>点击查看答案与解析</summary>\n\n${answerPart}\n\n</details>`;
        }
      } else {
        body = questionLines.join("\n");
      }
      result.push("<section data-exam-question>", body, "</section>");
    } else {
      for (const line of questionLines) result.push(line);
    }
    questionLines = [];
    inQuestion = false;
    foundOptions = false;
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (EXAM_QUESTION_RE.test(trimmed)) {
      flushQuestion();
      result.push(line);
      continue;
    }

    if (trimmed.startsWith("<h") && /^<h[1-6]/.test(trimmed)) {
      flushQuestion();
      result.push(line);
      continue;
    }

    const isQuestionStart = QUESTION_MARKER_RE.test(trimmed);
    const isOptionLine = OPTION_LINE_RE.test(trimmed);

    if (isQuestionStart && inQuestion) {
      flushQuestion();
    }

    if (!inQuestion && (isQuestionStart || isOptionLine)) {
      inQuestion = true;
      questionLines = [line];
      if (isOptionLine) foundOptions = true;
      continue;
    }

    if (inQuestion) {
      if (isOptionLine) foundOptions = true;
      if (trimmed === "" && foundOptions && i + 1 < lines.length) {
        const nextTrimmed = lines[i + 1].trim();
        if (ANSWER_LINE_RE.test(nextTrimmed) || DETAILS_OPEN_RE.test(nextTrimmed) || QUESTION_MARKER_RE.test(nextTrimmed) || /^<h[1-6]/.test(nextTrimmed)) {
          questionLines.push(line);
          flushQuestion();
          continue;
        }
      }
      questionLines.push(line);
      continue;
    }

    result.push(line);
  }

  flushQuestion();
  return result.join("\n");
}

function countNodes(node) {
  if (!node || typeof node !== "object") return 0;
  const children = Array.isArray(node.children) ? node.children : [];
  return 1 + children.reduce((sum, child) => sum + countNodes(child), 0);
}

export async function renderMarkdown(content) {
  const toc = [];
  const usedIds = new Set();
  const features = {
    hasCanvas: false,
    hasCharts: false,
    hasKatex: false,
    hasMarkmap: false,
    hasMermaid: false,
    hasScratchpad: false,
  };

  let chartIndex = 0;
  let canvasIndex = 0;
  let markmapIndex = 0;
  let markmapTransformer = null;

  const marked = new Marked(
    markedKatex({ throwOnError: false }),
    { gfm: true, breaks: false },
  );

  marked.use({
    renderer: {
      code({ text, lang }) {
        switch (lang?.toLowerCase()) {
          case "mermaid":
            features.hasMermaid = true;
            return handleMermaid(text);
          case "markmap":
          case "mindmap": {
            try {
              markmapTransformer ||= new Transformer();
              const root = markmapTransformer.transform(text).root;
              const html = handleMarkmap(JSON.stringify(root), markmapIndex, countNodes(root) > 50);
              markmapIndex += 1;
              features.hasMarkmap = true;
              return html;
            } catch {
              return `<pre class="chart-error">无效的 Markmap / Mindmap 内容:\n${escapeHtml(text)}</pre>`;
            }
          }
          case "chart": {
            const chart = handleChart(text, chartIndex);
            if (chart.accepted) {
              chartIndex += 1;
              features.hasCharts = true;
            }
            return chart.html;
          }
          case "svg":
            return handleSvg(text);
          case "canvas": {
            const canvas = handleCanvas(text, canvasIndex);
            if (canvas.accepted) {
              canvasIndex += 1;
              features.hasCanvas = true;
            }
            return canvas.html;
          }
          default:
            return false;
        }
      },
      heading({ tokens, depth }) {
        const text = extractTokenText(tokens || []);
        const id = makeSlug(text, usedIds);
        toc.push({ depth, text, id });
        return `<h${depth} id="${escapeHtml(id)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
    },
  });

  const rawHtml = marked.parse(content);
  const html = autoWrapQuestions(rawHtml);
  features.hasKatex = html.includes('class="katex');
  features.hasScratchpad = html.includes("data-exam-question");

  return { html, toc, features };
}
