import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Mitarbeiter, WerkzeugeGeraete, AusleiheRueckgabe, WartungPruefung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [mitarbeiter, setMitarbeiter] = useState<Mitarbeiter[]>([]);
  const [werkzeugeGeraete, setWerkzeugeGeraete] = useState<WerkzeugeGeraete[]>([]);
  const [ausleiheRueckgabe, setAusleiheRueckgabe] = useState<AusleiheRueckgabe[]>([]);
  const [wartungPruefung, setWartungPruefung] = useState<WartungPruefung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [mitarbeiterData, werkzeugeGeraeteData, ausleiheRueckgabeData, wartungPruefungData] = await Promise.all([
        LivingAppsService.getMitarbeiter(),
        LivingAppsService.getWerkzeugeGeraete(),
        LivingAppsService.getAusleiheRueckgabe(),
        LivingAppsService.getWartungPruefung(),
      ]);
      setMitarbeiter(mitarbeiterData);
      setWerkzeugeGeraete(werkzeugeGeraeteData);
      setAusleiheRueckgabe(ausleiheRueckgabeData);
      setWartungPruefung(wartungPruefungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [mitarbeiterData, werkzeugeGeraeteData, ausleiheRueckgabeData, wartungPruefungData] = await Promise.all([
          LivingAppsService.getMitarbeiter(),
          LivingAppsService.getWerkzeugeGeraete(),
          LivingAppsService.getAusleiheRueckgabe(),
          LivingAppsService.getWartungPruefung(),
        ]);
        setMitarbeiter(mitarbeiterData);
        setWerkzeugeGeraete(werkzeugeGeraeteData);
        setAusleiheRueckgabe(ausleiheRueckgabeData);
        setWartungPruefung(wartungPruefungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const mitarbeiterMap = useMemo(() => {
    const m = new Map<string, Mitarbeiter>();
    mitarbeiter.forEach(r => m.set(r.record_id, r));
    return m;
  }, [mitarbeiter]);

  const werkzeugeGeraeteMap = useMemo(() => {
    const m = new Map<string, WerkzeugeGeraete>();
    werkzeugeGeraete.forEach(r => m.set(r.record_id, r));
    return m;
  }, [werkzeugeGeraete]);

  return { mitarbeiter, setMitarbeiter, werkzeugeGeraete, setWerkzeugeGeraete, ausleiheRueckgabe, setAusleiheRueckgabe, wartungPruefung, setWartungPruefung, loading, error, fetchAll, mitarbeiterMap, werkzeugeGeraeteMap };
}