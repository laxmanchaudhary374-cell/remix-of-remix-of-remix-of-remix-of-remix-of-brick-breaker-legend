
import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { I18nProvider } from "@/utils/i18n";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import { showBannerAd, initAdMob } from "./utils/admob";
import Chartboost from "./utils/chartboost";
import OfflineNotice from './components/OfflineNotice';
import { audioManager } from './utils/audioManager';
const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    const startAds = async () => {
      await initAdMob();
      showBannerAd();
    };
    startAds();
  }, []);

  // Click sound on every button in the game
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('button, [role="button"]')) {
        audioManager.playButtonClick();
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
<OfflineNotice />

      <I18nProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
};

export default App;
