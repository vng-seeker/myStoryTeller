import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import Header from "./components/layout/Header";
import HomePage from "./pages/HomePage";
import CreatePage from "./pages/CreatePage";
import ReadPage from "./pages/ReadPage";
import SettingsPage from "./pages/SettingsPage";
import BatchPage from "./pages/BatchPage";
import StatusPage from "./pages/StatusPage";
import { useOfflineSync } from "./hooks/useOfflineSync";

export default function App() {
  useOfflineSync();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <div className="min-h-screen bg-cream">
      <Header />
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 lg:px-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<CreatePage />} />
          <Route path="/batch" element={<BatchPage />} />
          <Route path="/status" element={<StatusPage />} />
          <Route path="/story/:id" element={<ReadPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}
