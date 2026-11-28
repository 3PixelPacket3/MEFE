import { createRoot } from 'react-dom/client';
import './i18n/index.ts';
import App from './App.tsx';
import './index.css';
import { initMonitoring, MonitoringErrorBoundary } from './lib/monitoring.ts';

initMonitoring();

createRoot(document.getElementById('root')!).render(
  <MonitoringErrorBoundary>
    <App />
  </MonitoringErrorBoundary>
);
