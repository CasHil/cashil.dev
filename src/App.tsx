import { ReactNode } from "react";
import { BrowserRouter, StaticRouter } from "react-router-dom";
import Masthead from "./components/layout/Masthead";
import Body from "./components/Body/Body";
import Footer from "./components/layout/Footer";
import SwipeNavigationWrapper from "./components/common/SwipeNavigationWrapper";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";

function AppContent({ url }: { url?: string }) {
  const { t } = useLanguage();

  return (
    <div className="relative min-h-[100dvh] bg-canvas text-text-primary antialiased selection:bg-accent selection:text-ink-fixed overflow-x-clip pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0 print:min-h-0">
      <Router url={url}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 z-50 focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-5 rounded-full bg-accent text-ink-fixed font-semibold text-[15px] focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-canvas"
        >
          {t.nav.skip}
        </a>

        <Masthead />

        <div className="relative z-10 max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-6 sm:pt-8">
          <SwipeNavigationWrapper>
            <Body />
          </SwipeNavigationWrapper>
          <Footer />
        </div>
      </Router>
    </div>
  );
}

// The build renders every page to HTML once, at its own address, so a crawler
// that runs no JavaScript still reads the page (scripts/prerender.mjs). In the
// browser the router follows the address bar.
function Router({ url, children }: { url?: string; children: ReactNode }) {
  return url === undefined ? (
    <BrowserRouter>{children}</BrowserRouter>
  ) : (
    <StaticRouter location={url}>{children}</StaticRouter>
  );
}

export default function App({ url }: { url?: string } = {}) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppContent url={url} />
      </LanguageProvider>
    </ThemeProvider>
  );
}
