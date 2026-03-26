import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import MitarbeiterPage from '@/pages/MitarbeiterPage';
import WerkzeugeGeraetePage from '@/pages/WerkzeugeGeraetePage';
import AusleiheRueckgabePage from '@/pages/AusleiheRueckgabePage';
import WartungPruefungPage from '@/pages/WartungPruefungPage';

const WerkzeugAusleiheWizardPage = lazy(() => import('@/pages/intents/WerkzeugAusleiheWizardPage'));
const WartungPruefungWizardPage = lazy(() => import('@/pages/intents/WartungPruefungWizardPage'));

export default function App() {
  return (
    <HashRouter>
      <ActionsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="mitarbeiter" element={<MitarbeiterPage />} />
            <Route path="werkzeuge-&-geraete" element={<WerkzeugeGeraetePage />} />
            <Route path="ausleihe-&-rueckgabe" element={<AusleiheRueckgabePage />} />
            <Route path="wartung-&-pruefung" element={<WartungPruefungPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="intents/werkzeug-ausleihe" element={<Suspense fallback={null}><WerkzeugAusleiheWizardPage /></Suspense>} />
            <Route path="intents/wartung-pruefung" element={<Suspense fallback={null}><WartungPruefungWizardPage /></Suspense>} />
          </Route>
        </Routes>
      </ActionsProvider>
    </HashRouter>
  );
}
