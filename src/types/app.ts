// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Mitarbeiter {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    personalnummer?: string;
    abteilung?: LookupValue;
    telefon?: string;
    email?: string;
  };
}

export interface WerkzeugeGeraete {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    kategorie?: LookupValue;
    inventarnummer?: string;
    hersteller?: string;
    modell?: string;
    seriennummer?: string;
    anschaffungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    standort?: string;
    zustand?: LookupValue;
    pruefintervall_monate?: number;
    bild?: string;
    bemerkung_werkzeug?: string;
  };
}

export interface AusleiheRueckgabe {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    werkzeug?: string; // applookup -> URL zu 'WerkzeugeGeraete' Record
    mitarbeiter?: string; // applookup -> URL zu 'Mitarbeiter' Record
    ausleihdatum?: string; // Format: YYYY-MM-DD oder ISO String
    geplante_rueckgabe?: string; // Format: YYYY-MM-DD oder ISO String
    tatsaechliche_rueckgabe?: string; // Format: YYYY-MM-DD oder ISO String
    einsatzort?: string;
    zustand_ausleihe?: LookupValue;
    zustand_rueckgabe?: LookupValue;
    bemerkung_ausleihe?: string;
  };
}

export interface WartungPruefung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    werkzeug_wartung?: string; // applookup -> URL zu 'WerkzeugeGeraete' Record
    pruefart?: LookupValue;
    pruefdatum?: string; // Format: YYYY-MM-DD oder ISO String
    naechstes_pruefdatum?: string; // Format: YYYY-MM-DD oder ISO String
    pruefer_vorname?: string;
    pruefer_nachname?: string;
    ergebnis?: LookupValue;
    naechste_massnahme?: string;
    pruefbericht?: string;
    bemerkung_wartung?: string;
  };
}

export const APP_IDS = {
  MITARBEITER: '69c50c8b947aa7d8df76d716',
  WERKZEUGE_GERAETE: '69c50c90d1a7d834b70d2d60',
  AUSLEIHE_RUECKGABE: '69c50c91433dd7a9af02aa84',
  WARTUNG_PRUEFUNG: '69c50c925a4d56b298c6e880',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'mitarbeiter': {
    abteilung: [{ key: "aussendienst", label: "Außendienst" }, { key: "werkstatt", label: "Werkstatt" }, { key: "montage", label: "Montage" }, { key: "lager", label: "Lager" }, { key: "buero", label: "Büro" }],
  },
  'werkzeuge_&_geraete': {
    kategorie: [{ key: "handwerkzeug", label: "Handwerkzeug" }, { key: "elektrowerkzeug", label: "Elektrowerkzeug" }, { key: "messgeraet", label: "Messgerät" }, { key: "pruefgeraet", label: "Prüfgerät" }, { key: "hebewerkzeug", label: "Hebewerkzeug" }, { key: "schutzausruestung", label: "Schutzausrüstung" }, { key: "sonstiges", label: "Sonstiges" }],
    zustand: [{ key: "neuwertig", label: "Neuwertig" }, { key: "gut", label: "Gut" }, { key: "gebrauchsspuren", label: "Gebrauchsspuren" }, { key: "reparaturbeduertig", label: "Reparaturbedürftig" }, { key: "ausser_betrieb", label: "Außer Betrieb" }],
  },
  'ausleihe_&_rueckgabe': {
    zustand_ausleihe: [{ key: "neuwertig", label: "Neuwertig" }, { key: "gut", label: "Gut" }, { key: "gebrauchsspuren", label: "Gebrauchsspuren" }, { key: "reparaturbeduertig", label: "Reparaturbedürftig" }],
    zustand_rueckgabe: [{ key: "neuwertig", label: "Neuwertig" }, { key: "gut", label: "Gut" }, { key: "gebrauchsspuren", label: "Gebrauchsspuren" }, { key: "reparaturbeduertig", label: "Reparaturbedürftig" }, { key: "beschaedigt", label: "Beschädigt" }],
  },
  'wartung_&_pruefung': {
    pruefart: [{ key: "dguv_v3", label: "Regelmäßige Prüfung (DGUV V3)" }, { key: "sichtpruefung", label: "Sichtprüfung" }, { key: "wartung", label: "Wartung / Service" }, { key: "reparatur", label: "Reparatur" }, { key: "kalibrierung", label: "Kalibrierung" }, { key: "sonstige", label: "Sonstige Prüfung" }],
    ergebnis: [{ key: "bestanden", label: "Bestanden – keine Mängel" }, { key: "bestanden_maengel", label: "Bestanden – mit Mängeln" }, { key: "nicht_bestanden", label: "Nicht bestanden" }, { key: "ausser_betrieb", label: "Außer Betrieb gesetzt" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'mitarbeiter': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'personalnummer': 'string/text',
    'abteilung': 'lookup/select',
    'telefon': 'string/tel',
    'email': 'string/email',
  },
  'werkzeuge_&_geraete': {
    'bezeichnung': 'string/text',
    'kategorie': 'lookup/select',
    'inventarnummer': 'string/text',
    'hersteller': 'string/text',
    'modell': 'string/text',
    'seriennummer': 'string/text',
    'anschaffungsdatum': 'date/date',
    'standort': 'string/text',
    'zustand': 'lookup/radio',
    'pruefintervall_monate': 'number',
    'bild': 'file',
    'bemerkung_werkzeug': 'string/textarea',
  },
  'ausleihe_&_rueckgabe': {
    'werkzeug': 'applookup/select',
    'mitarbeiter': 'applookup/select',
    'ausleihdatum': 'date/date',
    'geplante_rueckgabe': 'date/date',
    'tatsaechliche_rueckgabe': 'date/date',
    'einsatzort': 'string/text',
    'zustand_ausleihe': 'lookup/select',
    'zustand_rueckgabe': 'lookup/select',
    'bemerkung_ausleihe': 'string/textarea',
  },
  'wartung_&_pruefung': {
    'werkzeug_wartung': 'applookup/select',
    'pruefart': 'lookup/select',
    'pruefdatum': 'date/date',
    'naechstes_pruefdatum': 'date/date',
    'pruefer_vorname': 'string/text',
    'pruefer_nachname': 'string/text',
    'ergebnis': 'lookup/radio',
    'naechste_massnahme': 'string/textarea',
    'pruefbericht': 'file',
    'bemerkung_wartung': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateMitarbeiter = StripLookup<Mitarbeiter['fields']>;
export type CreateWerkzeugeGeraete = StripLookup<WerkzeugeGeraete['fields']>;
export type CreateAusleiheRueckgabe = StripLookup<AusleiheRueckgabe['fields']>;
export type CreateWartungPruefung = StripLookup<WartungPruefung['fields']>;