// Slug mora biti isti kao u backend/API/Controllers/SitemapController.cs (Slugify)
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// "časovi matematike", "časovi engleskog jezika"
const PREDMET_GENITIV: Record<string, string> = {
  Matematika: 'matematike',
  Fizika: 'fizike',
  Hemija: 'hemije',
  Biologija: 'biologije',
  Geografija: 'geografije',
  Istorija: 'istorije',
  Informatika: 'informatike',
  Programiranje: 'programiranja',
  Ekonomija: 'ekonomije',
  Muzika: 'muzike',
  'Engleski jezik': 'engleskog jezika',
  'Njemački jezik': 'njemačkog jezika',
  'Francuski jezik': 'francuskog jezika',
  'Italijanski jezik': 'italijanskog jezika',
  'Ruski jezik': 'ruskog jezika',
  'Španski jezik': 'španskog jezika',
  'Srpski jezik': 'srpskog jezika',
  'Crnogorski jezik': 'crnogorskog jezika',
};

// "u Podgorici", "na Cetinju"
const GRAD_LOKATIV: Record<string, string> = {
  Podgorica: 'u Podgorici',
  Nikšić: 'u Nikšiću',
  Pljevlja: 'u Pljevljima',
  'Bijelo Polje': 'u Bijelom Polju',
  Danilovgrad: 'u Danilovgradu',
  Budva: 'u Budvi',
  Tuzi: 'u Tuzima',
  Bar: 'u Baru',
  'Herceg Novi': 'u Herceg Novom',
  Kotor: 'u Kotoru',
  Tivat: 'u Tivtu',
  Ulcinj: 'u Ulcinju',
  Cetinje: 'na Cetinju',
  Berane: 'u Beranama',
  Rožaje: 'u Rožajama',
  Kolašin: 'u Kolašinu',
  Mojkovac: 'u Mojkovcu',
  Plav: 'u Plavu',
  Gusinje: 'u Gusinju',
  Andrijevica: 'u Andrijevici',
  Petnjica: 'u Petnjici',
  Žabljak: 'na Žabljaku',
  Šavnik: 'u Šavniku',
  Plužine: 'u Plužinama',
  Zeta: 'u Zeti',
};

/** "Privatni časovi matematike" ili, za nepoznat predmet, "Privatni časovi: Xyz" */
export function casoviPredmeta(predmet: string): string {
  const genitiv = PREDMET_GENITIV[predmet];
  return genitiv ? `Privatni časovi ${genitiv}` : `Privatni časovi: ${predmet}`;
}

/** "u Podgorici" ili, za nepoznat grad, "– Xyz" */
export function uGradu(grad: string): string {
  return GRAD_LOKATIV[grad] ?? `– ${grad}`;
}
