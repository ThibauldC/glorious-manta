import { readFileSync } from "node:fs";
import MarkdownIt from "markdown-it";
import { cartridgeLabel } from "./scripts/cartridge-label.js";
import { cartridge, facets, formatNumber, genre, metaLine, numberPosts, playtime } from "./scripts/content-model.js";
import { rooms } from "./worker/rooms.js";

export default function (config) {
  const markdown = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight(code, language) {
      return language === "mermaid"
        ? `<pre class="mermaid">${markdown.utils.escapeHtml(code)}</pre>`
        : "";
    },
  });

  config.setLibrary("md", markdown);
  config.addGlobalData("currentYear", () => new Date().getFullYear());
  config.addGlobalData("rooms", rooms);
  config.addPassthroughCopy({
    public: ".",
    "sparkui/app.js": "spark-ui/app.js",
    "sparkui/cases.js": "spark-ui/cases.js",
    "sparkui/talk-cases.js": "spark-ui/talk-cases.js",
    "sparkui/style.css": "spark-ui/style.css",
  });
  config.ignores.add("README.md");
  config.ignores.add("sparkui/README.md");

  config.addCollection("posts", (collection) =>
    collection
      .getFilteredByGlob("./content/posts/*.md")
      .sort((a, b) => b.date - a.date),
  );

  config.addCollection("cartridges", (collection) => {
    const posts = collection.getFilteredByGlob("./content/posts/*.md");
    const numbers = numberPosts(posts);
    return [...posts]
      .sort((a, b) => b.date - a.date)
      .map((post) =>
        cartridge(
          { url: post.url, data: post.data, inputPath: post.inputPath, source: readFileSync(post.inputPath, "utf8") },
          numbers.get(post.inputPath),
        ),
      );
  });

  config.addShortcode("cartridgeLabel", cartridgeLabel);
  config.addFilter("playtime", playtime);
  config.addFilter("metaLine", metaLine);
  config.addFilter("facets", facets);
  config.addFilter("genre", genre);
  config.addFilter("postNumber", formatNumber);
  config.addFilter("readableDate", (value) =>
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value)),
  );
  config.addFilter("htmlDate", (value) =>
    new Date(value).toISOString().slice(0, 10),
  );
  config.addFilter("slug", (value) =>
    String(value)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
  );
  config.addFilter("allTags", (posts) =>
    [...new Set(posts.flatMap((post) => post.data.tags || []))].sort((a, b) =>
      a.localeCompare(b),
    ),
  );

  return {
    dir: { input: ".", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
}
