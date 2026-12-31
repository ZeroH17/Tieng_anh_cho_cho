import React, { Suspense, useEffect, useState } from 'react';
import { LearningProvider } from './store/useLearningStore';
import { LucianToastProvider } from './components/lucian/LucianToastProvider';
import { Layout } from './components/Layout';
import { DashboardView } from './views/DashboardView';
import { LessonSkeletonCard } from './components/lucian/LessonSkeletonCard';
import type { Lesson, NavTab, StudioTab, TrackId } from './types/learning';

// Lazy-load secondary views so the initial homepage JS stays light and fast
const LibraryView = React.lazy(() =>
  import('./views/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const ReadingView = React.lazy(() =>
  import('./views/ReadingView').then((m) => ({ default: m.ReadingView }))
);
const ArticlesView = React.lazy(() =>
  import('./views/ArticlesView').then((m) => ({ default: m.ArticlesView }))
);
const GrammarDrillsView = React.lazy(() =>
  import('./views/GrammarDrillsView').then((m) => ({ default: m.GrammarDrillsView }))
);
const WritingView = React.lazy(() =>
  import('./views/WritingView').then((m) => ({ default: m.WritingView }))
);
const LessonStudioView = React.lazy(() =>
  import('./views/LessonStudioView').then((m) => ({ default: m.LessonStudioView }))
);
const SrsReviewView = React.lazy(() =>
  import('./views/SrsReviewView').then((m) => ({ default: m.SrsReviewView }))
);
const ProgressView = React.lazy(() =>
  import('./views/ProgressView').then((m) => ({ default: m.ProgressView }))
);
const ProfileView = React.lazy(() =>
  import('./views/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const CustomizeView = React.lazy(() =>
  import('./views/CustomizeView').then((m) => ({ default: m.CustomizeView }))
);
const BackupView = React.lazy(() =>
  import('./views/BackupView').then((m) => ({ default: m.BackupView }))
);

const RouteFallback: React.FC = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-4" aria-busy="true">
    <LessonSkeletonCard isLoading />
    <LessonSkeletonCard isLoading />
    <LessonSkeletonCard isLoading />
  </div>
);

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [libraryTrack, setLibraryTrack] = useState<TrackId | 'all'>('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [openLessonId, setOpenLessonId] = useState<string | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | undefined>(undefined);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<StudioTab>('input');
  const [readingInitialId, setReadingInitialId] = useState<string | null>(null);
  const [writingInitialId, setWritingInitialId] = useState<string | null>(null);
  const [customizeCardId, setCustomizeCardId] = useState<string | null>(null);

  useEffect(() => {
    if (!openLessonId) {
      setActiveLesson(undefined);
      setLoadingLesson(false);
      return;
    }
    let active = true;
    setLoadingLesson(true);
    import('./data/lessons').then(({ getLessonById }) => {
      if (!active) return;
      setActiveLesson(getLessonById(openLessonId));
      setLoadingLesson(false);
    });
    return () => {
      active = false;
    };
  }, [openLessonId]);

  const handleNavigate = (tab: NavTab, trackFilter?: TrackId | 'all') => {
    setOpenLessonId(null);
    setActiveTab(tab);
    if (trackFilter) {
      setLibraryTrack(trackFilter);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLesson = (lessonId: string, initialTab: StudioTab = 'input') => {
    setStudioInitialTab(initialTab);
    setOpenLessonId(lessonId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToReading = (passageId?: string) => {
    setOpenLessonId(null);
    setReadingInitialId(passageId || null);
    setActiveTab('reading');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToWriting = (promptId?: string) => {
    setOpenLessonId(null);
    setWritingInitialId(promptId || null);
    setActiveTab('writing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCustomizeCard = (cardId: string) => {
    setOpenLessonId(null);
    setCustomizeCardId(cardId);
    setActiveTab('customize');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout
      activeTab={activeTab}
      onNavigate={(t) => handleNavigate(t)}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      inStudio={Boolean(openLessonId)}
    >
      <Suspense fallback={<RouteFallback />}>
        {openLessonId ? (
          loadingLesson || !activeLesson ? (
            <RouteFallback />
          ) : (
            <LessonStudioView
              lesson={activeLesson}
              initialTab={studioInitialTab}
              onBack={() => setOpenLessonId(null)}
              onGoToSrsCenter={() => handleNavigate('srs')}
              onGoToReading={handleGoToReading}
              onGoToWriting={handleGoToWriting}
            />
          )
        ) : activeTab === 'dashboard' ? (
          <DashboardView onOpenLesson={handleOpenLesson} onNavigate={handleNavigate} />
        ) : activeTab === 'library' ? (
          <LibraryView
            initialTrack={libraryTrack}
            globalSearch={globalSearch}
            onGlobalSearchChange={setGlobalSearch}
            onOpenLesson={(id) => handleOpenLesson(id, 'input')}
            onCustomizeCard={handleCustomizeCard}
          />
        ) : activeTab === 'reading' ? (
          <ReadingView
            initialPassageId={readingInitialId}
            onGoToWriting={handleGoToWriting}
            onCustomizeCard={handleCustomizeCard}
          />
        ) : activeTab === 'articles' ? (
          <ArticlesView
            onOpenLesson={(id) => handleOpenLesson(id, 'input')}
            onCustomizeCard={handleCustomizeCard}
          />
        ) : activeTab === 'grammar' ? (
          <GrammarDrillsView />
        ) : activeTab === 'writing' ? (
          <WritingView initialPromptId={writingInitialId} />
        ) : activeTab === 'srs' ? (
          <SrsReviewView />
        ) : activeTab === 'profile' ? (
          <ProfileView onNavigate={handleNavigate} />
        ) : activeTab === 'customize' ? (
          <CustomizeView
            initialCardId={customizeCardId}
            onClearInitialCard={() => setCustomizeCardId(null)}
          />
        ) : activeTab === 'backup' ? (
          <BackupView />
        ) : (
          <ProgressView onGoToBackup={() => handleNavigate('backup')} />
        )}
      </Suspense>
    </Layout>
  );
};

export function App() {
  return (
    <LearningProvider>
      <LucianToastProvider>
        <AppShell />
      </LucianToastProvider>
    </LearningProvider>
  );
}

export default App;
