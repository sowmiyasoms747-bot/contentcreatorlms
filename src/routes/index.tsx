import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Link, type RouteObject } from 'react-router-dom';
import { CreatorLayout, RequireSession } from '@/layouts/CreatorLayout';
import { SkeletonRows } from '@/components/ui/skeleton';
import { useCrumbs } from '@/store/chrome';

const LoginPage = lazy(() => import('@/modules/auth/LoginPage'));
const DashboardPage = lazy(() => import('@/modules/dashboard/DashboardPage'));
const AllocationPage = lazy(() => import('@/modules/allocation/AllocationPage'));
const CoursesPage = lazy(() => import('@/modules/courses/CoursesPage'));
const BuilderPage = lazy(() => import('@/modules/builder/BuilderPage'));
const StudentPreviewPage = lazy(() => import('@/modules/builder/StudentPreviewPage'));
const GamesPage = lazy(() => import('@/modules/games/GamesPage'));
const ConfigureGamePage = lazy(() => import('@/modules/games/ConfigureGamePage'));
const QuizzesPage = lazy(() => import('@/modules/quizzes/QuizzesPage'));
const QuizBuilderPage = lazy(() => import('@/modules/quizzes/QuizBuilderPage'));
const QuestionBankPage = lazy(() => import('@/modules/question-bank/QuestionBankPage'));
const MediaPage = lazy(() => import('@/modules/media/MediaPage'));
const ReviewsPage = lazy(() => import('@/modules/reviews/ReviewsPage'));
const SubmissionPage = lazy(() => import('@/modules/reviews/SubmissionPage'));
const AnalyticsPage = lazy(() => import('@/modules/analytics/AnalyticsPage'));
const NotificationsPage = lazy(() => import('@/modules/notifications/NotificationsPage'));
const SettingsPage = lazy(() => import('@/modules/settings/SettingsPage'));

const S = (el: ReactNode) => <Suspense fallback={<SkeletonRows rows={6} className="p-2" />}>{el}</Suspense>;

function NotFound() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Page not found' }]);
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <p className="font-heading text-6xl font-bold text-primary">404</p>
      <h1 className="mt-3 font-heading text-2xl font-bold">Page not found</h1>
      <p className="mt-2 max-w-md text-muted">The page you were looking for does not exist or was moved.</p>
      <Link to="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-ctl bg-primary px-4 font-semibold text-white hover:bg-primary-hover">
        Go to the dashboard
      </Link>
    </div>
  );
}

export const routes: RouteObject[] = [
  { path: '/login', element: S(<LoginPage />) },
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    path: '/courses/:courseId/preview',
    element: <RequireSession>{S(<StudentPreviewPage />)}</RequireSession>,
  },
  {
    element: <CreatorLayout />,
    children: [
      { path: '/dashboard', element: S(<DashboardPage />) },
      { path: '/allocation', element: S(<AllocationPage />) },
      { path: '/courses', element: S(<CoursesPage />) },
      // One route with an optional lesson segment, so the builder (and its unsaved state) persists across lesson switches.
      { path: '/courses/:courseId/build/:lessonId?', element: S(<BuilderPage />) },
      { path: '/games', element: S(<GamesPage />) },
      { path: '/games/new', element: S(<ConfigureGamePage />) },
      { path: '/games/:activityId', element: S(<ConfigureGamePage />) },
      { path: '/quizzes', element: S(<QuizzesPage />) },
      { path: '/quizzes/:quizId', element: S(<QuizBuilderPage />) },
      { path: '/question-bank', element: S(<QuestionBankPage />) },
      { path: '/media', element: S(<MediaPage />) },
      { path: '/reviews', element: S(<ReviewsPage />) },
      { path: '/reviews/:submissionId', element: S(<SubmissionPage />) },
      { path: '/analytics', element: S(<AnalyticsPage />) },
      { path: '/notifications', element: S(<NotificationsPage />) },
      { path: '/settings/:section?', element: S(<SettingsPage />) },
      { path: '*', element: <NotFound /> },
    ],
  },
];

export const routerFuture = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_partialHydration: true,
  v7_skipActionErrorRevalidation: true,
} as const;

export const createRouter = () => createBrowserRouter(routes, { future: routerFuture });
