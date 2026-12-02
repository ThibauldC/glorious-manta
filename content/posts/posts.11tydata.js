import { postSlug } from "../../scripts/content-model.js";

export default {
  layout: "post.njk",
  eleventyComputed: {
    permalink: ({ page }) => `/posts/${postSlug(page.fileSlug)}/index.html`,
    ogImage: ({ page }) => `/og/${postSlug(page.fileSlug)}.png`,
    description: ({ title }) => `${title} — Thibauld Croonenborghs`,
  },
};
