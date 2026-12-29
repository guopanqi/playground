export default {
  base: "./",
  build: {
    rollupOptions: {
      input: ["index.html", "v2/index.html", "song/index.html"],
    },
  },
};
