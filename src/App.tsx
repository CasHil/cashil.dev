import { Router } from "./platform/router";
import Masthead from "./components/layout/Masthead";
import Body from "./components/Body/Body";
import Footer from "./components/layout/Footer";
import SwipeNavigationWrapper from "./components/common/SwipeNavigationWrapper";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";

function AppContent({ url }: { url?: string | undefined }) {
  const { t } = useLanguage();

  return (
    <div className="relative min-h-[100dvh] bg-canvas text-text-primary antialiased selection:bg-accent selection:text-ink-fixed overflow-x-clip print:min-h-0">
      <Router url={url}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 z-50 focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-5 rounded-full bg-accent text-ink-fixed font-semibold text-[15px] focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-canvas"
        >
          {t.nav.skip}
        </a>

        <Masthead />

        <SwipeNavigationWrapper>
          <Body />
        </SwipeNavigationWrapper>
        <Footer />
      </Router>
    </div>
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
