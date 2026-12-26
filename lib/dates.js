// Dates en français, à l'heure de Paris (celle des clubs), côté serveur comme dans le navigateur
const ZONE = 'Europe/Paris';
const f = (o) => new Intl.DateTimeFormat('fr-FR', { timeZone: ZONE, ...o });
const JOUR = f({ weekday: 'long', day: 'numeric', month: 'long' });
const JOUR_COURT = f({ weekday: 'short', day: 'numeric', month: 'short' });
const HEURE = f({ hour: '2-digit', minute: '2-digit' });

const CLE = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
export const cleJour = (d) => CLE.format(new Date(d)); // « 2027-01-03 »

// Date et heure choisies dans un formulaire, à l'heure de Paris, vers un instant précis (heure d'été comprise)
export function instantParis(date, hm) {
  const [h, m] = hm.split(':').map(Number);
  const naif = Date.parse(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
  const decalage = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t)).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  const essai = naif - decalage(naif);
  return new Date(naif - decalage(essai));
}

const debutMaj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const jour = (d) => JOUR.format(new Date(d)); // « samedi 3 janvier »
export const jourCourt = (d) => JOUR_COURT.format(new Date(d)).replace(/\./g, ''); // « sam 3 janv »
export const heure = (d) => HEURE.format(new Date(d)).replace(':', 'h').replace(/h00$/, 'h').replace(/^0/, ''); // « 14h30 », « 9h »
export const Jour = (d) => debutMaj(jour(d));

// « Samedi 3 janvier, 14h à 18h »
export function creneau({ debut, fin }) {
  const memeJour = fin && jour(debut) === jour(fin);
  if (!fin) return `${Jour(debut)}, ${heure(debut)}`;
  return memeJour ? `${Jour(debut)}, ${heure(debut)} à ${heure(fin)}` : `${Jour(debut)}, ${heure(debut)}, au ${jour(fin)}, ${heure(fin)}`;
}

// Fichier .ics : s'ouvre dans l'agenda de l'iPhone, d'Android ou d'Outlook
const ics = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const propre = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function agenda({ id, titre, debut, fin, lieu, details, url }) {
  const lignes = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Turnover//FR', 'BEGIN:VEVENT',
    `UID:${id}@turnover-sport.fr`, `DTSTAMP:${ics(new Date())}`, `DTSTART:${ics(debut)}`, `DTEND:${ics(fin || new Date(new Date(debut).getTime() + 2 * 36e5))}`,
    `SUMMARY:${propre(titre)}`, lieu && `LOCATION:${propre(lieu)}`, (details || url) && `DESCRIPTION:${propre([details, url].filter(Boolean).join('\n'))}`, url && `URL:${url}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${propre(titre)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ];
  return lignes.filter(Boolean).join('\r\n');
}
export function telechargerAgenda(evenement) {
  const url = URL.createObjectURL(new Blob([agenda(evenement)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'turnover.ics'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
