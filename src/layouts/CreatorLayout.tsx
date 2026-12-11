import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useSession } from '@/store/session';

/** Protected shell. No session → /login (remembering where the user was going). */
export function CreatorLayout() {
  const creator = useSession((s) => s.creator);
  const location = useLocation();
  if (!creator) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only z-[100] rounded bg-primary px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-5 focus:outline-none md:px-7 md:py-7">
          <div key={location.pathname} className="mx-auto w-full max-w-content animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

/** Same guard without the admin shell (student preview). */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const creator = useSession((s) => s.creator);
  const location = useLocation();
  if (!creator) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}
