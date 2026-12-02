/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Tema do shadcn (mapa para variáveis CSS geradas pelo init)
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
        },
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        sidebar: {
          DEFAULT: "var(--sidebar)",
          foreground: "var(--sidebar-foreground)",
          primary: "var(--sidebar-primary)",
          "primary-foreground": "var(--sidebar-primary-foreground)",
          accent: "var(--sidebar-accent)",
          "accent-foreground": "var(--sidebar-accent-foreground)",
          border: "var(--sidebar-border)",
          ring: "var(--sidebar-ring)",
        },
        trello: {
          // Paleta observada no Trello (bundles CSS públicos)
          blue: "#0079BF",
          blueHover: "#026AA7",
          navy: "#172B4D",
          navyLight: "#44546F",
          list: "#F1F2F4",
          listHover: "#E4E6EA",
          surface: "#FFFFFF",
          border: "#091E4224",
          text: "#172B4D",
          muted: "#44546F",
          faint: "#626F86",
        },
        label: {
          green: "#61BD4F",
          yellow: "#F2D600",
          orange: "#FF9F1A",
          red: "#EB5A46",
          purple: "#C377E0",
          blue: "#0079BF",
          sky: "#00C2E0",
          lime: "#51E898",
          pink: "#FF78CB",
          black: "#355263",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Noto Sans",
          "Ubuntu",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 0 rgba(9,30,66,0.25), 0 2px 4px rgba(9,30,66,0.18), 0 0 0 1px rgba(9,30,66,0.06)",
        "card-hover": "0 10px 20px -6px rgba(9,30,66,0.35), 0 4px 8px rgba(9,30,66,0.18), 0 0 0 1px rgba(9,30,66,0.08)",
        list: "0 2px 4px rgba(9,30,66,0.18), 0 8px 16px -4px rgba(9,30,66,0.25), 0 0 0 1px rgba(9,30,66,0.08), inset 0 1px 0 rgba(255,255,255,0.7)",
        popover:
          "0 8px 16px -4px rgba(9,30,66,0.25), 0 0 0 1px rgba(9,30,66,0.08)",
      },
    },
  },
  plugins: [],
};
