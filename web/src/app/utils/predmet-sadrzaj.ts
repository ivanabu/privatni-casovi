// Jedinstven tekst za landing stranice najtraženijih predmeta (/casovi/:predmet).
// Ključ je naziv predmeta tačno kao u bazi. Predmeti koji nisu ovdje dobijaju samo generički uvod.

export interface PredmetSadrzaj {
  uvod: string[];
  teme: { nivo: string; opis: string }[];
}

export const PREDMET_SADRZAJ: Record<string, PredmetSadrzaj> = {
  Matematika: {
    uvod: [
      'Matematika je predmet kod kojeg se praznine u znanju najbrže gomilaju: ako se jedna oblast ne savlada, sljedeća postaje mnogo teža. Zato su privatni časovi matematike najtraženiji – bilo da učenik treba da popravi ocjenu, nadoknadi propušteno gradivo ili se pripremi za kontrolni, maturu ili prijemni ispit.',
      'Na individualnom času nastavnik prati tempo učenika, objašnjava gradivo na više načina i zadaje zadatke tačno onog nivoa koji je potreban. Časovi se mogu držati uživo ili online, a mnogi nastavnici rade i sa studentima tehničkih i ekonomskih fakulteta.',
    ],
    teme: [
      {
        nivo: 'Osnovna škola',
        opis: 'Razlomci i decimalni brojevi, procenti, jednačine i nejednačine, geometrija (obim, površina, zapremina) i priprema za provjeru znanja na kraju osnovne škole.',
      },
      {
        nivo: 'Srednja škola',
        opis: 'Funkcije, stepeni i korijeni, logaritmi, trigonometrija, analitička geometrija, nizovi, izvodi i integrali, kao i priprema za maturu.',
      },
      {
        nivo: 'Fakultet',
        opis: 'Matematička analiza, linearna algebra, vjerovatnoća i statistika – priprema za kolokvijume i ispite.',
      },
    ],
  },
  Fizika: {
    uvod: [
      'Fizika spaja razumijevanje pojava sa računanjem, pa učenicima često nije problem sama formula, već kako da je primijene na zadatak. Na privatnim časovima fizike nastavnik kroz primjere iz svakodnevnog života objašnjava zakonitosti, a zatim sa učenikom rješava zadatke korak po korak.',
      'Časovi su korisni za popravljanje ocjene, pripremu za kontrolne i pismene zadatke, takmičenja, maturu i prijemne ispite na tehničkim fakultetima.',
    ],
    teme: [
      {
        nivo: 'Osnovna škola',
        opis: 'Kretanje i brzina, sila, rad i energija, pritisak, toplota i osnove elektriciteta.',
      },
      {
        nivo: 'Srednja škola',
        opis: 'Kinematika i dinamika, zakoni održanja, termodinamika, elektromagnetizam, oscilacije i talasi, optika i moderna fizika.',
      },
      {
        nivo: 'Fakultet',
        opis: 'Fizika za studente tehničkih i prirodnih nauka – rješavanje zadataka za kolokvijume i ispite.',
      },
    ],
  },
  Hemija: {
    uvod: [
      'Hemija traži i učenje pojmova i rješavanje računskih zadataka – od periodnog sistema i hemijskih veza do stehiometrije i organskih jedinjenja. Na privatnim časovima hemije nastavnik pomaže učeniku da poveže teoriju sa zadacima i da gradivo zaista razumije, a ne samo nauči napamet.',
      'Časovi su posebno traženi među učenicima koji se pripremaju za maturu i prijemne ispite na medicini, stomatologiji, farmaciji i drugim prirodnim naukama.',
    ],
    teme: [
      {
        nivo: 'Osnovna škola',
        opis: 'Supstance i smješe, atomi i molekuli, periodni sistem elemenata i pisanje hemijskih jednačina.',
      },
      {
        nivo: 'Srednja škola',
        opis: 'Hemijske veze, stehiometrija, rastvori, kiseline i baze, oksido-redukcija i organska hemija.',
      },
      {
        nivo: 'Prijemni ispit i fakultet',
        opis: 'Priprema za prijemni na medicini i farmaciji, opšta, neorganska i organska hemija za studente.',
      },
    ],
  },
  Informatika: {
    uvod: [
      'Informatika obuhvata sve od osnovnog rada na računaru do algoritama i programiranja. Privatni časovi informatike pomažu učenicima da savladaju školsko gradivo, ali i odraslima koji žele da nauče programe koji im trebaju za posao.',
      'Nastavnik prilagođava čas cilju: popravljanje ocjene, priprema za takmičenje, priprema za studije informatike i računarstva ili sticanje praktičnih vještina.',
    ],
    teme: [
      {
        nivo: 'Osnovna škola',
        opis: 'Rad u Wordu, Excelu i PowerPointu, bezbjedno korišćenje interneta i osnove algoritama.',
      },
      {
        nivo: 'Srednja škola',
        opis: 'Algoritmi i strukture podataka, programiranje (Python, C, C++), baze podataka i priprema za takmičenja.',
      },
      {
        nivo: 'Odrasli',
        opis: 'Rad na računaru, Excel za posao i osnove programiranja.',
      },
    ],
  },
  Programiranje: {
    uvod: [
      'Programiranje se najbrže uči kroz praksu – pisanjem koda uz nekoga ko odmah objasni grešku. Na privatnim časovima programiranja učite jezik i tempom koji vama odgovaraju, bilo da ste učenik, student ili neko ko želi da promijeni karijeru.',
      'Nastavnici rade sa potpunim početnicima, ali i sa studentima kojima treba pomoć oko projekata, kolokvijuma i ispita.',
    ],
    teme: [
      {
        nivo: 'Početnici',
        opis: 'Osnove programiranja kroz Python ili JavaScript, logika i algoritmi.',
      },
      {
        nivo: 'Učenici i studenti',
        opis: 'C, C++, Java, strukture podataka, objektno-orijentisano programiranje i pomoć oko zadataka i projekata.',
      },
      {
        nivo: 'Web i praktični projekti',
        opis: 'HTML, CSS i JavaScript, izrada web stranica i aplikacija, rad sa Gitom.',
      },
    ],
  },
  'Engleski jezik': {
    uvod: [
      'Privatni časovi engleskog jezika prilagođavaju se cilju: školsko gradivo i ocjene, konverzacija, poslovni engleski ili priprema za međunarodne ispite. Individualni rad daje mnogo više prilike za govor nego grupna nastava, pa se samopouzdanje u komunikaciji brzo gradi.',
      'Časovi se drže uživo ili online, za djecu, srednjoškolce, studente i odrasle, na svim nivoima – od početnog (A1) do naprednog (C2).',
    ],
    teme: [
      {
        nivo: 'Djeca i osnovna škola',
        opis: 'Vokabular, gramatika kroz igru, čitanje i pisanje i pomoć oko domaćih zadataka.',
      },
      {
        nivo: 'Srednja škola i fakultet',
        opis: 'Gramatika, pisanje eseja i priprema za maturu i ispite.',
      },
      {
        nivo: 'Odrasli',
        opis: 'Konverzacija, poslovni engleski i priprema za IELTS, TOEFL i Cambridge ispite.',
      },
    ],
  },
};
