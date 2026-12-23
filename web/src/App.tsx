import { Suspense, useEffect } from "react";
import { SkeletonPage } from "./components/ui/Skeleton";
import { Routes, Route, useLocation, type Location } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { lazyWithReload } from "./lib/lazyWithReload";

const AppLayout = lazyWithReload(() =>
  import("./components/AppLayout").then((module) => ({ default: module.AppLayout })),
);
const HomePage = lazyWithReload(() =>
  import("./pages/HomePage").then((module) => ({ default: module.HomePage })),
);
const GroupsPage = lazyWithReload(() =>
  import("./pages/GroupsPage").then((module) => ({ default: module.GroupsPage })),
);
const GroupDetailPage = lazyWithReload(() =>
  import("./pages/GroupDetailPage").then((module) => ({ default: module.GroupDetailPage })),
);
const MyCharactersPage = lazyWithReload(() =>
  import("./pages/MyCharactersPage").then((module) => ({ default: module.MyCharactersPage })),
);
const CharacterSheetPage = lazyWithReload(() =>
  import("./pages/CharacterSheetPage").then((module) => ({ default: module.CharacterSheetPage })),
);
const GroupJournalPage = lazyWithReload(() =>
  import("./pages/GroupJournalPage").then((module) => ({ default: module.GroupJournalPage })),
);
const CharacterJournalPage = lazyWithReload(() =>
  import("./pages/CharacterJournalPage").then((module) => ({
    default: module.CharacterJournalPage,
  })),
);
const GroupMusicPage = lazyWithReload(() =>
  import("./pages/GroupMusicPage").then((module) => ({ default: module.GroupMusicPage })),
);
const GroupMapPage = lazyWithReload(() =>
  import("./pages/GroupMapPage").then((module) => ({ default: module.GroupMapPage })),
);
const GroupEnemiesPage = lazyWithReload(() =>
  import("./pages/GroupEnemiesPage").then((module) => ({ default: module.GroupEnemiesPage })),
);
const CharacterProfileModal = lazyWithReload(() =>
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
    <ErrorBoundary resetKey={location.pathname}>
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
    </ErrorBoundary>
  );
}
