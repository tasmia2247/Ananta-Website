import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles.css';
import App from './App.jsx';
import { ConfirmProvider, ToastProvider } from './ui.jsx';

// A data router is required for unsaved-changes protection (useBlocker).
const router = createBrowserRouter([
  { path: '*', element: <ToastProvider><ConfirmProvider><App /></ConfirmProvider></ToastProvider> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
