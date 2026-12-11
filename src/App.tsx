import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { createRouter } from '@/routes';

export function App() {
  const [router] = useState(createRouter);
  return (
    <TooltipProvider delayDuration={200}>
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
      <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
    </TooltipProvider>
  );
}
