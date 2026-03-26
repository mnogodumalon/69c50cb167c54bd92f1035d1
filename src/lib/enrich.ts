import type { EnrichedAusleiheRueckgabe, EnrichedWartungPruefung } from '@/types/enriched';
import type { AusleiheRueckgabe, Mitarbeiter, WartungPruefung, WerkzeugeGeraete } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface AusleiheRueckgabeMaps {
  werkzeugeGeraeteMap: Map<string, WerkzeugeGeraete>;
  mitarbeiterMap: Map<string, Mitarbeiter>;
}

export function enrichAusleiheRueckgabe(
  ausleiheRueckgabe: AusleiheRueckgabe[],
  maps: AusleiheRueckgabeMaps
): EnrichedAusleiheRueckgabe[] {
  return ausleiheRueckgabe.map(r => ({
    ...r,
    werkzeugName: resolveDisplay(r.fields.werkzeug, maps.werkzeugeGeraeteMap, 'bezeichnung'),
    mitarbeiterName: resolveDisplay(r.fields.mitarbeiter, maps.mitarbeiterMap, 'vorname', 'nachname'),
  }));
}

interface WartungPruefungMaps {
  werkzeugeGeraeteMap: Map<string, WerkzeugeGeraete>;
}

export function enrichWartungPruefung(
  wartungPruefung: WartungPruefung[],
  maps: WartungPruefungMaps
): EnrichedWartungPruefung[] {
  return wartungPruefung.map(r => ({
    ...r,
    werkzeug_wartungName: resolveDisplay(r.fields.werkzeug_wartung, maps.werkzeugeGeraeteMap, 'bezeichnung'),
  }));
}
