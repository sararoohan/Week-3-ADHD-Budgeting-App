import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import Box from "@mui/material/Box";

// Inter font, loaded from the self-hosted @fontsource/inter package
// in the weights we use.
import "@fontsource/inter/300.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";

import theme from "@/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "ADHD Budget",
  description: "A calmer, ADHD-friendly way to manage your money.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {/* AppRouterCacheProvider makes Emotion's styles render correctly
            on the server so there's no style flicker on first load. */}
        <AppRouterCacheProvider>
          {/* ThemeProvider applies our theme everywhere; CssBaseline is a
              consistent cross-browser style reset. */}
          <ThemeProvider theme={theme}>
            <CssBaseline />
            {/* Skip-to-content link (WCAG 2.4.1 Bypass Blocks). It's the first
                focusable element on every page: visually hidden until it
                receives keyboard focus, then it appears in the top-left so a
                keyboard user can jump straight to the main content. */}
            <Box
              component="a"
              href="#main-content"
              sx={{
                position: "absolute",
                left: 8,
                top: 8,
                // Above every MUI layer (tooltip = 1500) so it's never covered.
                zIndex: 2000,
                px: 2,
                py: 1,
                borderRadius: 1,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                textDecoration: "none",
                fontWeight: 500,
                // Hidden until focused: lifted off-screen, revealed on focus.
                transform: "translateY(-150%)",
                transition: "transform 0.15s ease-in-out",
                "&:focus": {
                  transform: "translateY(0)",
                },
              }}
            >
              Skip to main content
            </Box>
            {/* Single <main> landmark for the whole app (WCAG 1.3.1).
                tabIndex=-1 lets the skip link move focus here on activation. */}
            <Box
              component="main"
              id="main-content"
              tabIndex={-1}
              sx={{ "&:focus": { outline: "none" } }}
            >
              {children}
            </Box>
          </ThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
