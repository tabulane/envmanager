import { stringify as stringifyYaml } from "yaml";

export type Quote = "none" | "single" | "double";

export interface EnvEntry {
  key: string;
  value: string;
  quote: Quote;
  exported: boolean;
  /** 1-based line number in the source text. */
  line: number;
}

export interface EnvIssue {
  line: number;
  severity: "error" | "warning";
  message: string;
}

export interface ParsedEnv {
  entries: EnvEntry[];
  issues: EnvIssue[];
}

export type ExportFormat = "json" | "yaml" | "example";

export function parseEnv(text: string): ParsedEnv {
  const entries: EnvEntry[] = [];
  const issues: EnvIssue[] = [];
  const seen = new Map<string, number>();
  const lines = text.split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) return;

    const match = /^\s*(export\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(.*)$/.exec(rawLine);
    if (!match) {
      issues.push({
        line: lineNo,
        severity: "error",
        message: `Not a KEY=VALUE line: ${trimmed.slice(0, 60)}`,
      });
      return;
    }

    const exported = !!match[1];
    const key = match[2];
    const rest = match[3];

    let value = "";
    let quote: Quote = "none";
    if (rest.startsWith('"')) {
      quote = "double";
      const parsed = readDoubleQuoted(rest);
      if (!parsed) {
        issues.push({ line: lineNo, severity: "error", message: `Unbalanced double quotes for ${key}` });
        value = rest.slice(1);
      } else {
        value = parsed;
      }
    } else if (rest.startsWith("'")) {
      quote = "single";
      const end = rest.indexOf("'", 1);
      if (end === -1) {
        issues.push({ line: lineNo, severity: "error", message: `Unbalanced single quotes for ${key}` });
        value = rest.slice(1);
      } else {
        value = rest.slice(1, end);
      }
    } else {
      // Unquoted: an inline comment starts at whitespace followed by #.
      value = rest.replace(/\s+#.*$/, "").trim();
    }

    const firstLine = seen.get(key);
    if (firstLine !== undefined) {
      issues.push({
        line: lineNo,
        severity: "warning",
        message: `Duplicate key ${key} (first defined on line ${firstLine}); the later value wins`,
      });
    } else {
      seen.set(key, lineNo);
    }

    entries.push({ key, value, quote, exported, line: lineNo });
  });

  return { entries, issues };
}

function readDoubleQuoted(rest: string): string | null {
  let out = "";
  for (let i = 1; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === '"') return out;
    if (ch === "\\" && i + 1 < rest.length) {
      const next = rest[++i];
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else out += next;
      continue;
    }
    out += ch;
  }
  return null;
}

/** Masked preview: keys stay visible, values are hidden. */
export function maskEnv(parsed: ParsedEnv): string {
  const lines = parsed.entries.map((e) => {
    const prefix = e.exported ? "export " : "";
    return `${prefix}${e.key}=${e.value === "" ? "" : "••••••••"}`;
  });
  return lines.join("\n") + (lines.length ? "\n" : "");
}

export function toObject(parsed: ParsedEnv): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const e of parsed.entries) obj[e.key] = e.value;
  return obj;
}

export function convertEnv(parsed: ParsedEnv, to: ExportFormat): string {
  switch (to) {
    case "json":
      return JSON.stringify(toObject(parsed), null, 2) + "\n";
    case "yaml":
      return stringifyYaml(toObject(parsed));
    case "example":
      return toExample(parsed);
  }
}

/** A .env.example template: same keys, empty values, de-duplicated. */
export function toExample(parsed: ParsedEnv): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const e of parsed.entries) {
    if (seen.has(e.key)) continue;
    seen.add(e.key);
    lines.push(`${e.exported ? "export " : ""}${e.key}=`);
  }
  return lines.join("\n") + (lines.length ? "\n" : "");
}

export function formatIssues(issues: EnvIssue[]): string {
  if (issues.length === 0) return "No issues found.\n";
  return (
    issues
      .map((i) => `Line ${i.line} [${i.severity}] ${i.message}`)
      .join("\n") + "\n"
  );
}
