export default {
  distDir: process.env.LIVECHORDS_HTTP_TEST ? ".next-test" : ".next",
  async rewrites() {
    const preview = process.env.NODE_ENV === "development" && process.env.LIVECHORDS_LOCAL_PREVIEW === "1";
    return { beforeFiles: preview ? [{ source: "/", destination: "/prototype-preview" }] : [] };
  },
};
