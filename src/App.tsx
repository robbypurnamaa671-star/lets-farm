import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { HashRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { cleanupOrphanPhotos, initDatabase } from './db/init';
import { BottomNav, TABS } from './components/BottomNav';
import { Toaster } from './components/Toaster';
import { Button, Loading } from './components/ui';
import { handleBackPress } from './lib/backstack';
import { useSettings } from './lib/settings';
import { installThemeWatcher } from './lib/theme';
import { isNative } from './lib/platform';
import { onNotificationTap, rescheduleAllReminders } from './lib/notifications';
import { evaluateProgress } from './lib/progress';
import { Onboarding } from './screens/Onboarding';
import { Home } from './screens/Home';

const Explore = lazy(() => import('./screens/Explore'));
const CropDetail = lazy(() => import('./screens/CropDetail'));
const Farm = lazy(() => import('./screens/Farm'));
const ProjectDetail = lazy(() => import('./screens/ProjectDetail'));
const PlantingDetail = lazy(() => import('./screens/PlantingDetail'));
const Tasks = lazy(() => import('./screens/Tasks'));
const Learn = lazy(() => import('./screens/Learn'));
const LessonReader = lazy(() => import('./screens/LessonReader'));
const Journal = lazy(() => import('./screens/Journal'));
const Finance = lazy(() => import('./screens/Finance'));
const Harvests = lazy(() => import('./screens/Harvests'));
const Tools = lazy(() => import('./screens/Tools'));
const Calculator = lazy(() => import('./screens/Calculator'));
const Watering = lazy(() => import('./screens/Watering'));
const Achievements = lazy(() => import('./screens/Achievements'));
const Inspiration = lazy(() => import('./screens/Inspiration'));
const Profile = lazy(() => import('./screens/Profile'));
const Settings = lazy(() => import('./screens/Settings'));

const TAB_PATHS = TABS.map((t) => t.to);

function ScrollManager() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

/** Android hardware back button: close overlays first, then go back, then exit. */
function BackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!isNative()) return;
    const sub = CapApp.addListener('backButton', () => {
      if (handleBackPress()) return;
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
      if (idx > 0) navigate(-1);
      else if (location.pathname !== '/') navigate('/', { replace: true });
      else CapApp.exitApp();
    });
    return () => {
      sub.then((s) => s.remove());
    };
  }, [navigate, location.pathname]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    onNotificationTap(() => navigate('/tasks')).then((c) => (cleanup = c));
    return () => cleanup?.();
  }, [navigate]);
  return null;
}

function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const showNav = TAB_PATHS.includes(pathname);
  return (
    <div className="mx-auto min-h-full max-w-lg" style={{ paddingLeft: 'var(--safe-left)', paddingRight: 'var(--safe-right)' }}>
      <main style={{ paddingBottom: showNav ? 'calc(var(--nav-h) + var(--safe-bottom) + 16px)' : 'calc(var(--safe-bottom) + 24px)' }}>{children}</main>
      {showNav && <BottomNav />}
      {/* Solid backdrop behind the Android status bar (the app draws edge-to-edge). */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 bg-bg" style={{ height: 'var(--safe-top)' }} />
    </div>
  );
}

function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="safe-top flex flex-col items-center px-6 pt-24 text-center">
      <div className="text-5xl">🌾</div>
      <h1 className="mt-4 text-xl font-bold">This page wandered off</h1>
      <p className="mt-2 text-ink-2">It may have been deleted.</p>
      <Button className="mt-6" onClick={() => navigate('/', { replace: true })}>
        Back to Home
      </Button>
    </div>
  );
}

export function App() {
  const settings = useSettings();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    installThemeWatcher();
    initDatabase()
      .then(async () => {
        setState('ready');
        // Settle any progress that may be pending (e.g. after an app update), quietly.
        evaluateProgress(true).catch(() => undefined);
        rescheduleAllReminders().catch(() => undefined);
        cleanupOrphanPhotos().catch(() => undefined);
      })
      .catch((e: Error) => {
        console.error(e);
        setError(e?.message ?? String(e));
        setState('error');
      })
      .finally(() => {
        if (isNative()) SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
      });
  }, []);

  if (state === 'loading') return <Loading label="Preparing your farm…" />;
  if (state === 'error') {
    return (
      <div className="safe-top px-6 pt-24 text-center">
        <div className="text-5xl">🥀</div>
        <h1 className="mt-4 text-xl font-bold">Lets Farm could not open its storage</h1>
        <p className="mt-2 text-sm text-ink-2">Your data has not been deleted. Please close and reopen the app. If this keeps happening, free up some storage space on your device.</p>
        <p className="mt-4 rounded-xl bg-surface-3 p-3 text-left font-mono text-xs break-all text-ink-3">{error}</p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <HashRouter>
      <Toaster />
      {!settings.onboardingDone ? (
        <Onboarding />
      ) : (
        <>
          <ScrollManager />
          <BackButtonHandler />
          <Shell>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/explore/:cropId" element={<CropDetail />} />
                <Route path="/farm" element={<Farm />} />
                <Route path="/farm/:projectId" element={<ProjectDetail />} />
                <Route path="/planting/:plantingId" element={<PlantingDetail />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/learn" element={<Learn />} />
                <Route path="/learn/:lessonId" element={<LessonReader />} />
                <Route path="/journal" element={<Journal />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/harvests" element={<Harvests />} />
                <Route path="/tools" element={<Tools />} />
                <Route path="/tools/watering" element={<Watering />} />
                <Route path="/tools/:calcId" element={<Calculator />} />
                <Route path="/achievements" element={<Achievements />} />
                <Route path="/inspiration" element={<Inspiration />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Shell>
        </>
      )}
    </HashRouter>
  );
}
