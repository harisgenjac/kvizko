import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { useUser } from "./context/UserContext";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import ProfilePage from "./pages/ProfilePage";
import HomePage from "./pages/HomePage";
import DocsPage from "./pages/DocsPage";
import LessonPage from "./pages/LessonPage";
import QuizSetupPage from "./pages/QuizSetupPage";
import QuizPage from "./pages/QuizPage";
import QuizResultPage from "./pages/QuizResultPage";
import MistakesPage from "./pages/MistakesPage";
import StatsPage from "./pages/StatsPage";
import SettingsPage from "./pages/SettingsPage";

// Bez prijave sve vodi na izbor profila
function RequireUser() {
  const { user, isChecking } = useUser();
  if (isChecking) return <Spinner />;
  if (!user) return <Navigate to="/profil" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/profil" element={<ProfilePage />} />
        <Route element={<RequireUser />}>
          {/* Kviz u toku je preko cijelog ekrana, bez donje navigacije */}
          <Route path="/kviz/:quizId" element={<QuizPage />} />
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/docs/:lessonId" element={<LessonPage />} />
            <Route path="/kviz" element={<QuizSetupPage />} />
            <Route path="/kviz/:quizId/rezultat" element={<QuizResultPage />} />
            <Route path="/greske" element={<MistakesPage />} />
            <Route path="/statistika" element={<StatsPage />} />
            <Route path="/postavke" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Analytics />
    </>
  );
}
