import { defineConfig } from "@hebilicious/cssforge";

export default defineConfig({
  colors: {
    palette: {
      value: {
        forge: { value: { ember: "#ff6b2b" } },
      },
    },
  },
  spacing: {
    custom: {
      gap: { value: { sm: "8px", md: "16px" } },
    },
  },
});
