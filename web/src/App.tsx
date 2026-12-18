import { lazy, Suspense, useEffect } from "react";
import { SkeletonPage } from "./components/ui/Skeleton";
import { Routes, Route, useLocation, type Location } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";

const AppLayout = lazy(() =>
  import("./components/AppLayout").then((module) => ({ default: module.AppLayout })),
);
const HomePage = lazy(() =>
  import("./pages/HomePage").then((module) => ({ default: module.HomePage })),
);
const GroupsPage = lazy(() =>
  import("./pages/GroupsPage").then((module) => ({ default: module.GroupsPage })),
);
const GroupDetailPage = lazy(() =>
  import("./pages/GroupDetailPage").then((module) => ({ default: module.GroupDetailPage })),
);
const MyCharactersPage = lazy(() =>
  import("./pages/MyCharactersPage").then((module) => ({ default: module.MyCharactersPage })),
);
const CharacterSheetPage = lazy(() =>
  import("./pages/CharacterSheetPage").then((module) => ({ default: module.CharacterSheetPage })),
);
const GroupJournalPage = lazy(() =>
  import("./pages/GroupJournalPage").then((module) => ({ default: module.GroupJournalPage })),
);
const CharacterJournalPage = lazy(() =>
  import("./pages/CharacterJournalPage").then((module) => ({
    default: module.CharacterJournalPage,
  })),
);
const GroupMusicPage = lazy(() =>
  import("./pages/GroupMusicPage").then((module) => ({ default: module.GroupMusicPage })),
);
const GroupMapPage = lazy(() =>
  import("./pages/GroupMapPage").then((module) => ({ default: module.GroupMapPage })),
);
const GroupEnemiesPage = lazy(() =>
  import("./pages/GroupEnemiesPage").then((module) => ({ default: module.GroupEnemiesPage })),
);
const CharacterProfileModal = lazy(() =>
  import("./components/character/CharacterProfileModal").then((module) => ({
    default: module.CharacterProfileModal,
  })),
);

export function App() {
  const location = useLocation();
  const backgroundLocation = (location.state as { backgroundLocation?: Location } | null)
    ?.backgroundLocation;

  const pathname = (backgroundLocation ?? location).pathname;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Suspense
      fallback={
        <div className="page">
          <SkeletonPage />
        </div>
      }
    >
      <Routes location={backgroundLocation ?? location}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/groups/:id" element={<GroupDetailPage />} />
            <Route path="/groups/:id/journal" element={<GroupJournalPage />} />
            <Route path="/groups/:id/journal/:pageId" element={<GroupJournalPage />} />
            <Route path="/groups/:id/music" element={<GroupMusicPage />} />
            <Route path="/groups/:id/map" element={<GroupMapPage />} />
            <Route path="/groups/:id/enemies" element={<GroupEnemiesPage />} />
            <Route path="/characters" element={<MyCharactersPage />} />
            <Route path="/characters/:id" element={<CharacterSheetPage />} />
            <Route path="/characters/:id/journal" element={<CharacterJournalPage />} />
            <Route path="/characters/:id/journal/:pageId" element={<CharacterJournalPage />} />
          </Route>
        </Route>
      </Routes>

      {backgroundLocation && (
        <Suspense fallback={null}>
          <Routes>
            <Route path="/characters/:id" element={<CharacterProfileModal />} />
          </Routes>
        </Suspense>
      )}
    </Suspense>
  );
}
