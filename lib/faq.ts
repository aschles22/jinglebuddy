import fs from "fs";
import path from "path";
import matter from "gray-matter";

export type FaqStatus = "draft" | "ready" | "published";
export type FaqCategory =
  | "general"
  | "parent"
  | "kid"
  | "privacy"
  | "troubleshooting";

export type FaqEntry = {
  id: string;
  title: string;
  category: FaqCategory;
  status: FaqStatus;
  priority: "high" | "medium" | "low";
  tags: string[];
  last_updated: string;
  slug: string;
  body: string;
};

const FAQ_DIR = path.join(process.cwd(), "content", "faq");

function isFaqFile(name: string) {
  return name.endsWith(".md") && name !== "README.md" && name !== "_index.md";
}

export function getAllFaqs(): FaqEntry[] {
  if (!fs.existsSync(FAQ_DIR)) return [];

  const files = fs.readdirSync(FAQ_DIR).filter(isFaqFile);

  const entries = files.map((filename) => {
    const fullPath = path.join(FAQ_DIR, filename);
    const raw = fs.readFileSync(fullPath, "utf8");
    const { data, content } = matter(raw);

    return {
      id: String(data.id ?? filename.replace(/\.md$/, "")),
      title: String(data.title ?? ""),
      category: (data.category as FaqCategory) ?? "general",
      status: (data.status as FaqStatus) ?? "draft",
      priority: (data.priority as "high" | "medium" | "low") ?? "medium",
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      last_updated: String(data.last_updated ?? ""),
      slug: filename.replace(/\.md$/, ""),
      body: content.trim(),
    } satisfies FaqEntry;
  });

  const priorityOrder = { high: 0, medium: 1, low: 2 };

  return entries.sort((a, b) => {
    const p = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (p !== 0) return p;
    return a.title.localeCompare(b.title);
  });
}

export function getFaqsByStatus(status: FaqStatus | FaqStatus[]): FaqEntry[] {
  const allowed = Array.isArray(status) ? status : [status];
  return getAllFaqs().filter((f) => allowed.includes(f.status));
}

export function getFaqBySlug(slug: string): FaqEntry | null {
  return getAllFaqs().find((f) => f.slug === slug) ?? null;
}

/** For a future public FAQ page: only ready + published */
export function getPublishableFaqs(): FaqEntry[] {
  return getFaqsByStatus(["ready", "published"]);
}