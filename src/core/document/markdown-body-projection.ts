import { parser } from "@lezer/markdown";

export interface MarkdownTaskMarker {
  /** UTF-16 offsets within the source line, excluding a file BOM. */
  readonly checkboxOffset: number;
  readonly contentOffset: number;
}

export interface MarkdownBodyLineProjection {
  readonly sourceLine: number;
  readonly rawText: string;
  readonly visibleText: string;
  /** Visible body text with inline code spans masked for syntax consumers. */
  readonly semanticText: string;
  /** Visible preview content after the task prefix, with resolved link labels and hidden markup removed. */
  readonly previewText: string;
  /** Writable task metadata, with protected syntax blocked at the same offsets. */
  readonly taskText: string;
  /** Semantic text with escaped syntax and link metadata masked for tags. */
  readonly tagText: string;
  readonly taskMarker: MarkdownTaskMarker | null;
}

export interface MarkdownBodyProjection {
  readonly lines: readonly MarkdownBodyLineProjection[];
  readonly linkCount: number;
  readonly markdownImageTargets: readonly string[];
  readonly wikiEmbedTargets: readonly string[];
}

interface MaskRange {
  readonly from: number;
  readonly to: number;
}

interface ContainerMark extends MaskRange {
  readonly containerFrom: number;
}

interface MarkdownLink extends MaskRange {
  readonly displayLabel: MaskRange;
  readonly reference: string | null;
  readonly image: boolean;
  readonly destination: string | null;
  readonly label: MaskRange | null;
  readonly taskContent: MaskRange | null;
}

/**
 * CommonMark block/container boundaries determine code spans and list markers.
 * Hidden text is replaced with spaces, retaining UTF-16 offsets and newlines.
 * Task labels retain inline code, while writable markers and metadata do not.
 */
export function projectMarkdownBody(
  body: string,
  bodyStartLine: number,
): MarkdownBodyProjection {
  const originalTree = parser.parse(body);
  const { comments, containerMarks, originalBlocks } = collectSyntaxContext(body, originalTree);
  const uncommented = maskRanges(body, comments);
  const rawLines = body.split("\n");
  const syntax = createSyntaxInput(body, uncommented, rawLines, comments, containerMarks);
  const blocks: MaskRange[] = [];
  const inline: MaskRange[] = [];
  const markers: MaskRange[] = [];
  const tagMasks: MaskRange[] = [];
  const taskMasks: MaskRange[] = [];
  const previewMarks: MaskRange[] = [];
  const blockHtmlTags: MaskRange[] = [];
  const references: (MaskRange & { label: string; destination: string })[] = [];
  const links: MarkdownLink[] = [];
  const tree = comments.length === 0 ? originalTree : parser.parse(syntax);
  tree.iterate({
    enter(node) {
      if (node.name === "FencedCode" || node.name === "CodeBlock") {
        blocks.push({ from: node.from, to: node.to });
        return false;
      }
      if (node.name === "InlineCode") {
        inline.push({ from: node.from, to: node.to });
        return false;
      }
      if (node.name === "ListMark") markers.push({ from: node.from, to: node.to });
      if (node.name === "URL" || node.name === "LinkTitle" || node.name === "Escape") {
        tagMasks.push({ from: node.from, to: node.to });
      }
      if (node.name === "HTMLBlock") {
        for (const part of parser.parseInline(syntax.slice(node.from, node.to), node.from)) {
          if (parser.nodeSet.types[part.type]?.name === "HTMLTag") blockHtmlTags.push(part);
        }
      }
      if (node.name === "EmphasisMark") previewMarks.push({ from: node.from, to: node.to });
      if (node.name === "HTMLTag") taskMasks.push({ from: node.from, to: node.to });
      if (node.name === "LinkReference") {
        const label = node.node.getChild("LinkLabel");
        const url = node.node.getChild("URL");
        if (label !== null && url !== null) {
          references.push({
            destination: syntax.slice(url.from, url.to),
            to: node.to,
            label: normalizeReference(syntax.slice(label.from + 1, label.to - 1)),
            from: node.from,
          });
        }
        tagMasks.push({ from: node.from, to: node.to });
      }
      if (node.name === "Link" || node.name === "Image") {
        const marks = node.node.getChildren("LinkMark");
        const opening = marks[0];
        const closing = marks[1];
        if (opening === undefined || closing === undefined) return;
        const label = node.node.getChild("LinkLabel");
        const explicitLabel = label === null ? "" : syntax.slice(label.from + 1, label.to - 1);
        const isInline = marks.some((mark) => syntax.slice(mark.from, mark.to) === "(");
        const url = node.node.getChild("URL");
        links.push({
          image: node.name === "Image",
          displayLabel: { from: opening.to, to: closing.from },
          destination: url === null ? null : syntax.slice(url.from, url.to),
          from: node.from, to: node.to,
          reference: isInline ? null : normalizeReference(
            explicitLabel || syntax.slice(opening.to, closing.from),
          ),
          label: label === null ? null : { from: label.from, to: label.to },
          // Explicit display labels do not identify their target. Shortcut and
          // collapsed references share that identity, so they stay protected.
          taskContent: node.name === "Link" && (isInline || explicitLabel.trim() !== "")
            ? { from: opening.to, to: closing.from } : null,
        });
      }
    },
  });
  // Comment suffixes can become paragraphs in the syntax input. Genuine code
  // blocks from the original tree must not become paragraph continuations.
  const codeBlocks = comments.length === 0 ? blocks
    : [...originalBlocks, ...blocks].sort((left, right) => left.from - right.from);
  const visible = maskRanges(uncommented, codeBlocks);
  const visibleLines = visible.split("\n");
  const semantic = maskRanges(visible, inline);
  const semanticLines = semantic.split("\n");
  const definitions = references.filter((reference) => semantic[reference.from] === "[");
  const referenceTargets = new Map<string, string>();
  for (const definition of definitions) {
    if (!referenceTargets.has(definition.label)) {
      referenceTargets.set(definition.label, definition.destination);
    }
  }
  const wikiLinks = Array.from(semantic.matchAll(/!?\[\[[^[\]\n]+\]\]/gu))
    .filter((match) => !isEscaped(semantic, match.index))
    .map((match) => {
      const from = match.index;
      const to = from + match[0].length;
      let alias = -1;
      if (!match[0].startsWith("!")) {
        for (let index = from + 2; index < to - 2; index += 1) {
          if (semantic[index] === "|" && !isEscaped(semantic, index)) { alias = index; break; }
        }
      }
      return { from, to, taskContent: alias < 0 ? null : { from: alias + 1, to: to - 2 } };
    });
  const resolvedLinks = links.filter((link) =>
    (semantic[link.from] === "[" || semantic[link.from] === "!") &&
    !containsOffset(wikiLinks, link.from) &&
    (link.reference === null || referenceTargets.has(link.reference)));
  const markdownImages: MarkdownLink[] = [];
  for (const link of resolvedLinks) {
    // An inner image in the alt text describes its parent; it is not rendered separately.
    if (link.image && link.from >= (markdownImages.at(-1)?.to ?? 0)) markdownImages.push(link);
  }
  const markdownImageTargets = markdownImages.map((image) =>
    image.reference === null ? image.destination ?? "" : referenceTargets.get(image.reference)!);
  const previewSource = maskRanges(semantic, [...definitions, ...markdownImages].sort((a, b) => a.from - b.from));
  const previewLines = previewSource === semantic ? semanticLines : previewSource.split("\n");
  const hiddenPreviewMarkup = [
    ...blockHtmlTags, ...taskMasks,
    ...resolvedLinks.filter(link => !link.image).flatMap(link => [
      { from: link.from, to: link.displayLabel.from },
      { from: link.displayLabel.to, to: link.to },
    ]),
  ].sort((left, right) => left.from - right.from);
  const wikiEmbedTargets: string[] = [];
  if (previewSource.includes("![[")) {
    // Mask metadata at its original offsets. Deleting it before scanning can
    // form a false `![[` opener, and stripping emphasis can change a filename.
    const embedLines = hiddenPreviewMarkup.length === 0 ? previewLines
      : maskRanges(previewSource, hiddenPreviewMarkup).split("\n");
    let lineOffset = 0;
    for (const [index, line] of embedLines.entries()) {
      for (let cursor = 0; cursor < line.length;) {
        const from = line.indexOf("![[", cursor);
        if (from < 0) break;
        cursor = from + 3;
        if (isEscaped(line, from)) continue;
        const end = findWikiEmbedEnd(line, cursor);
        if (end === null) break;
        wikiEmbedTargets.push(previewLines[index]!.slice(cursor, end));
        cursor = end + 2;
        previewMarks.push({ from: lineOffset + from, to: lineOffset + cursor });
      }
      lineOffset += line.length + 1;
    }
  }
  const previewMarkup = [...previewMarks, ...hiddenPreviewMarkup]
    .sort((left, right) => left.from - right.from);
  let previewCursor = 0;
  const linkLabels = resolvedLinks.flatMap((link) => link.label === null ? [] : [link.label]);
  const tagLines = maskRanges(semantic, [...tagMasks, ...wikiLinks, ...linkLabels]
    .sort((left, right) => left.from - right.from)).split("\n");
  const protectedLinks = [...wikiLinks, ...resolvedLinks].flatMap((link) => link.taskContent === null
    ? [{ from: link.from, to: link.to }]
    : [{ from: link.from, to: link.taskContent.from }, { from: link.taskContent.to, to: link.to }]);
  // A non-whitespace blocker prevents a date marker from matching across a
  // hidden link/code/comment and erasing that content from the task summary.
  const taskLines = maskRanges(body, [...comments, ...codeBlocks, ...inline, ...tagMasks, ...taskMasks, ...protectedLinks]
    .sort((left, right) => left.from - right.from), "\uFFFC").split("\n");
  let offset = 0;
  let markerCursor = 0;
  const taskCheckboxes = new Set<number>();
  const lines = rawLines.map((rawText, index) => {
    const visibleText = visibleLines[index] ?? "";
    const semanticText = semanticLines[index] ?? "";
    let taskMarker: MarkdownTaskMarker | null = null;
    while (markerCursor < markers.length && markers[markerCursor]!.from < offset + rawText.length) {
      const marker = markers[markerCursor++]!;
      const from = marker.from - offset;
      const to = marker.to - offset;
      if (from < 0 || semanticText.slice(from, to).trim().length === 0) continue;
      const prefix = /^([\t ]+)\[([ xX])\][\t ]+/u.exec(visibleText.slice(to));
      if (prefix === null) continue;
      const contentOffset = to + prefix[0].length;
      if (semanticText.slice(from, contentOffset) !== visibleText.slice(from, contentOffset)) continue;
      if (visibleText.slice(contentOffset).length === 0) continue;
      taskMarker = Object.freeze({
        checkboxOffset: to + prefix[1]!.length + 1,
        contentOffset,
      });
      taskCheckboxes.add(offset + taskMarker.checkboxOffset - 1);
    }
    const previewLine = previewLines[index] ?? "";
    const lineEnd = offset + rawText.length;
    let previewStart = offset + (taskMarker?.contentOffset ?? 0);
    let previewText = "";
    // Keep punctuation adjacent to its label. A multiline tag or link can
    // also cover the beginning of the following line.
    while (previewCursor < previewMarkup.length && previewMarkup[previewCursor]!.from < lineEnd) {
      const mark = previewMarkup[previewCursor]!;
      if (mark.from > previewStart) previewText += previewLine.slice(previewStart - offset, mark.from - offset);
      previewStart = Math.max(previewStart, mark.to);
      if (mark.to > lineEnd) break;
      previewCursor++;
    }
    previewText += previewLine.slice(previewStart - offset);
    offset += rawText.length + 1;
    return Object.freeze({
      sourceLine: bodyStartLine + index,
      rawText, visibleText, semanticText, previewText,
      taskText: taskMarker === null ? taskLines[index] ?? "" : maskBareTaskUrls(taskLines[index] ?? ""),
      tagText: tagLines[index] ?? "", taskMarker,
    });
  });
  return Object.freeze({
    lines: Object.freeze(lines),
    markdownImageTargets: Object.freeze(markdownImageTargets),
    wikiEmbedTargets: Object.freeze(wikiEmbedTargets),
    linkCount: wikiLinks.length + resolvedLinks.filter((link) => !taskCheckboxes.has(link.from)).length,
  });
}

function findWikiEmbedEnd(line: string, startIndex: number): number | null {
  for (let index = startIndex; index < line.length - 1; index += 1) {
    if (line[index] === "\\") {
      index += 1;
      continue;
    }
    if (line[index] === "]" && line[index + 1] === "]") return index;
  }
  return null;
}

/** Obsidian also makes unbracketed URLs clickable; their bytes are never writable task metadata. */
function maskBareTaskUrls(text: string): string {
  return text.replace(/\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"\uFFFC]+/giu, (url) => {
    let parentheses = 0;
    let brackets = 0;
    let end = 0;
    for (; end < url.length; end += 1) {
      const character = url[end];
      if (character === "(") parentheses += 1;
      else if (character === ")" && --parentheses < 0) break;
      else if (character === "[") brackets += 1;
      else if (character === "]" && --brackets < 0) break;
    }
    return "\uFFFC".repeat(end) + url.slice(end);
  });
}

function collectSyntaxContext(body: string, tree: ReturnType<typeof parser.parse>): Readonly<{
  comments: readonly MaskRange[];
  containerMarks: readonly ContainerMark[];
  originalBlocks: readonly MaskRange[];
}> {
  if (!body.includes("<!--") && !body.includes("%%")) {
    return { comments: [], containerMarks: [], originalBlocks: [] };
  }
  const codes: MaskRange[] = [];
  const originalBlocks: MaskRange[] = [];
  const marks: ContainerMark[] = [];
  tree.iterate({
    enter(node) {
      if (node.name === "FencedCode" || node.name === "CodeBlock" || node.name === "InlineCode") {
        const code = { from: node.from, to: node.to };
        codes.push(code);
        if (node.name !== "InlineCode") originalBlocks.push(code);
        return false;
      }
      if (node.name === "ListMark" || node.name === "QuoteMark") {
        const containerName = node.name === "ListMark" ? "ListItem" : "Blockquote";
        let container = node.node.parent;
        while (container !== null && container.name !== containerName) container = container.parent;
        marks.push({
          from: node.from, to: node.to, containerFrom: container?.from ?? node.from,
        });
      }
    },
  });
  const comments: MaskRange[] = [];
  const discardedCodes = new Set<MaskRange>();
  const commentOpening = /<!--|%%/gu;
  let cursor = 0;
  let codeCursor = 0;
  let discardCursor = 0;
  while (cursor < body.length) {
    // Search both forms together instead of rescanning the remaining body
    // for an absent delimiter after every comment of the other form.
    commentOpening.lastIndex = cursor;
    const opening = commentOpening.exec(body);
    if (opening === null) break;
    const isHtml = opening[0] === "<!--";
    const from = opening.index;
    if (isEscaped(body, from)) {
      cursor = from + (isHtml ? 4 : 2);
      continue;
    }
    while (codeCursor < codes.length && (codes[codeCursor]?.to ?? 0) <= from) codeCursor += 1;
    const code = codes[codeCursor];
    if (code !== undefined && code.from <= from && !discardedCodes.has(code)) {
      cursor = code.to;
      continue;
    }
    // An actual comment owns everything through its raw closing delimiter.
    // A fence inside an unclosed inline comment must not hide that delimiter
    // or keep hiding later body text after the comment has ended.
    const delimiter = isHtml ? "-->" : "%%";
    const closing = body.indexOf(delimiter, from + (isHtml ? 4 : 2));
    const to = closing === -1 ? body.length : closing + delimiter.length;
    comments.push({ from, to });
    while (discardCursor < codes.length && (codes[discardCursor]?.from ?? body.length) < to) {
      const candidate = codes[discardCursor];
      if (candidate !== undefined && candidate.from >= from) discardedCodes.add(candidate);
      discardCursor += 1;
    }
    cursor = to;
  }
  // Continuation quote marks can lie within the raw comment range. Retain
  // their real outer container, but never revive containers begun in a comment.
  const containerMarks = marks.filter((mark) => !containsOffset(comments, mark.containerFrom));
  return {
    comments, containerMarks,
    originalBlocks: originalBlocks.filter((block) => !discardedCodes.has(block)),
  };
}

function normalizeReference(label: string): string {
  return label.trim().replace(/\s+/gu, " ").toUpperCase().toLowerCase();
}

function isEscaped(text: string, offset: number): boolean {
  let backslashes = 0;
  for (let index = offset - 1; text[index] === "\\"; index -= 1) backslashes += 1;
  return backslashes % 2 === 1;
}

function createSyntaxInput(
  body: string,
  uncommented: string,
  rawLines: readonly string[],
  comments: readonly MaskRange[],
  containerMarks: readonly ContainerMark[],
): string {
  if (comments.length === 0) return body;
  const characters = uncommented.split("");
  for (const mark of containerMarks) {
    for (let index = mark.from; index < mark.to; index += 1) characters[index] = body[index]!;
  }
  const contentLines = maskRanges(uncommented, containerMarks).split("\n");
  let offset = 0;
  for (const [index, line] of rawLines.entries()) {
    // A hidden comment is not code indentation inside a list or quote. A
    // placeholder only precedes real visible content; blank containers stay blank.
    if ((contentLines[index] ?? "").trim().length > 0) {
      for (let column = 0; column < line.length; column += 1) {
        const character = line[column]!;
        if (characters[offset + column] !== character && /\S/u.test(character)) {
          characters[offset + column] = "a";
          break;
        }
      }
    }
    offset += line.length + 1;
  }
  return characters.join("");
}

function containsOffset(ranges: readonly MaskRange[], offset: number): boolean {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const range = ranges[middle]!;
    if (offset < range.from) high = middle - 1;
    else if (offset >= range.to) low = middle + 1;
    else return true;
  }
  return false;
}

function maskRanges(body: string, ranges: readonly MaskRange[], replacement = " "): string {
  if (ranges.length === 0) return body;
  const parts: string[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.to <= cursor) continue;
    const from = Math.max(cursor, range.from);
    parts.push(body.slice(cursor, from));
    // Replace each UTF-16 code unit, including both halves of an emoji.
    parts.push(body.slice(from, range.to).replace(/[^\n]/g, replacement));
    cursor = range.to;
  }
  parts.push(body.slice(cursor));
  return parts.join("");
}
