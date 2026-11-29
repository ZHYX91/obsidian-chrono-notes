const NOTE_PREVIEW_MAX_LINES = 4;
const NOTE_PREVIEW_MAX_LENGTH = 280;

const IMAGE_EXTENSIONS = new Set([
  "avif",
  "bmp",
  "gif",
  "jpeg",
  "jpg",
  "png",
  "svg",
  "webp",
]);
const AUDIO_EXTENSIONS = new Set([
  "aac",
  "flac",
  "m4a",
  "mp3",
  "ogg",
  "wav",
]);
const VIDEO_EXTENSIONS = new Set([
  "avi",
  "m4v",
  "mov",
  "mp4",
  "mpeg",
  "webm",
]);

export interface NoteEmbedStatistics {
  readonly imageCount: number;
  readonly pdfCount: number;
  readonly audioCount: number;
  readonly videoCount: number;
  readonly noteCount: number;
  readonly otherCount: number;
}

export interface NotePreviewSummary {
  readonly text: string | null;
  readonly embeds: NoteEmbedStatistics;
}

export const EMPTY_NOTE_EMBED_STATISTICS: NoteEmbedStatistics = Object.freeze({
  imageCount: 0,
  pdfCount: 0,
  audioCount: 0,
  videoCount: 0,
  noteCount: 0,
  otherCount: 0,
});

export function deriveNotePreview(projection: MarkdownBodyProjection): NotePreviewSummary {
  const counts: MutableNoteEmbedStatistics = {
    imageCount: 0,
    pdfCount: 0,
    audioCount: 0,
    videoCount: 0,
    noteCount: 0,
    otherCount: 0,
  };
  for (const destination of projection.markdownImageTargets) {
    const target = destination.startsWith("<") && destination.endsWith(">")
      ? destination.slice(1, -1) : destination;
    incrementEmbedCount(counts, classifyEmbed(target, false));
  }
  for (const target of projection.wikiEmbedTargets) {
    incrementEmbedCount(counts, classifyEmbed(target, true));
  }
  const lines: string[] = [];
  let totalLength = 0;

  for (const line of projection.lines) {
    const cleaned = cleanPreviewLine(line.previewText);
    if (cleaned === null) continue;

    const remaining = NOTE_PREVIEW_MAX_LENGTH - totalLength;
    if (remaining <= 0) break;
    const clipped = cleaned.length > remaining
      ? `${cleaned.slice(0, Math.max(0, remaining - 1)).trimEnd()}…`
      : cleaned;
    lines.push(clipped);
    totalLength += clipped.length;
    if (lines.length >= NOTE_PREVIEW_MAX_LINES || cleaned.length > remaining) break;
  }

  return Object.freeze({
    text: lines.length === 0 ? null : lines.join("\n"),
    embeds: freezeEmbedStatistics(counts),
  });
}

export function summarizeNotePreview(body: string): string | null {
  return deriveNotePreview(projectMarkdownBody(body, 0)).text;
}

function cleanPreviewLine(line: string): string | null {
  const text = line
    .trim()
    .replace(/^>\s*/, "")
    .replace(/^#{1,6}(?:\s+|$)/, "")
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+\.\s+/, "")
    .replace(/^\[!.*?\]\s*/, "")
    .replace(/\[\[([^\]]+)\]\]/g, (_match, target: string) =>
      formatWikiLink(target))
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(~~|==)(\S(?:.*?\S)?)\1/gu, "$2")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0 ? null : text;
}

function formatWikiLink(target: string): string {
  const parts = target.split("|");
  return (parts[1] ?? parts[0] ?? "").trim();
}

type NoteEmbedKind = "image" | "pdf" | "audio" | "video" | "note" | "other";

interface MutableNoteEmbedStatistics {
  imageCount: number;
  pdfCount: number;
  audioCount: number;
  videoCount: number;
  noteCount: number;
  otherCount: number;
}

function classifyEmbed(target: string, wikiEmbed: boolean): NoteEmbedKind {
  const name = getEmbedName(target);
  const extension = getExtension(name);
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (extension === "pdf") return "pdf";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (wikiEmbed && (extension.length === 0 || extension === "md"))
    return "note";
  return "other";
}

function getEmbedName(target: string): string {
  const withoutAlias = target.split("|")[0]?.trim() ?? "";
  const withoutAnchor = withoutAlias.split("#")[0]?.trim() ?? "";
  const withoutQuery = withoutAnchor.split("?")[0]?.trim() ?? "";
  try {
    const url = new URL(withoutQuery);
    const pathnameName = url.pathname.split("/").filter(Boolean).pop();
    return decodeURIComponent(pathnameName || url.hostname || withoutQuery);
  } catch {
    return withoutQuery.split(/[\\/]/).filter(Boolean).pop() ?? withoutQuery;
  }
}

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot <= 0 ? "" : filename.slice(lastDot + 1).toLowerCase();
}

function incrementEmbedCount(
  counts: MutableNoteEmbedStatistics,
  kind: NoteEmbedKind,
): void {
  switch (kind) {
    case "image":
      counts.imageCount += 1;
      break;
    case "pdf":
      counts.pdfCount += 1;
      break;
    case "audio":
      counts.audioCount += 1;
      break;
    case "video":
      counts.videoCount += 1;
      break;
    case "note":
      counts.noteCount += 1;
      break;
    case "other":
      counts.otherCount += 1;
      break;
  }
}

function freezeEmbedStatistics(
  counts: MutableNoteEmbedStatistics,
): NoteEmbedStatistics {
  const total = counts.imageCount +
    counts.pdfCount +
    counts.audioCount +
    counts.videoCount +
    counts.noteCount +
    counts.otherCount;
  return total === 0 ? EMPTY_NOTE_EMBED_STATISTICS : Object.freeze({ ...counts });
}
import {
  projectMarkdownBody,
  type MarkdownBodyProjection,
} from "../document/markdown-body-projection";
