#!/usr/bin/env bash
# Automatska Lighthouse mjerenja za poglavlje 4 (scenariji S1-S3).
# Potrebno: Node.js 18+ i Google Chrome.  Pokretanje:  bash mjeri.sh
# Ako se prekine, pokreni ponovo: vec urađena mjerenja se preskacu.

# ===== PODESI OVO =====
A="https://naucime-nopwa.vercel.app"        # verzija bez PWA (NG_CONFIG=nopwa), bez / na kraju
B="https://www.privatnicasovi.me"           # verzija sa PWA - OBAVEZNO sa www (bez www ide preusmjeravanje 307)
NASTAVNIK_ID="n20"                          # javni id profila, kao u adresi /nastavnik/n20
N=10                                        # broj ponavljanja
# ======================

STRANICE=("" "nastavnici" "nastavnik/$NASTAVNIK_ID")
LH="npx --yes lighthouse@12.8.2"
# Headless: ne zavisi od toga da li je prozor u prvom planu (inace Lighthouse javlja NO_FCP)
COMMON="--only-categories=performance --output=json --quiet --throttling-method=devtools"
HEADLESS="--headless=new"
# Mobilni profil: sporiji 4G (Lighthouse standard) i 3G (oko 700 kb/s, RTT oko 300 ms); CPU usporen 4x.
# Vrijednosti su vec prilagodjene za devtools metodu (RTT x 3,75; protok x 0,9), kao u Lighthouse-u.
MOB_4G="--throttling.requestLatencyMs=562.5 --throttling.downloadThroughputKbps=1474.56 --throttling.uploadThroughputKbps=675 --throttling.cpuSlowdownMultiplier=4"
MOB_3G="--throttling.requestLatencyMs=1125 --throttling.downloadThroughputKbps=630 --throttling.uploadThroughputKbps=630 --throttling.cpuSlowdownMultiplier=4"
DESK="--preset=desktop"

REZ="$PWD/rez"
mkdir -p "$REZ"
ime() {
  local stranica=${1%%/*}
  echo "${stranica:-home}"  # Zadrži postojeće nazive JSON izvještaja.
}
url_za() { [ "$1" = A ] && echo "$A" || echo "$B"; }
profil_za() { echo "$REZ/chrome_profil_$1"; }

# Jedno Lighthouse mjerenje sa do 3 pokusaja; neuspjesan rezultat se brise da ne ude u obradu
lh() { # izlaz url chrome_flags dodatne_opcije...
  local OUT=$1 URL=$2 FLAGS=$3; shift 3
  for pokusaj in 1 2 3; do
    $LH "$URL" $COMMON "$@" --chrome-flags="$FLAGS" --output-path="$OUT" >/dev/null 2>&1
    if [ -f "$OUT" ] && ! grep -q '"runtimeError"' "$OUT"; then return 0; fi
    echo "    ! pokusaj $pokusaj nije uspio, ponavljam"
    rm -f "$OUT"; sleep 5
  done
  echo "    ! preskacem $OUT"
}

mjeri() { # verzija profil scenario stranica i dodatne_opcije...
  local V=$1 P=$2 S=$3 STR=$4 I=$5; shift 5
  local OUT="$REZ/${V}_${P}_${S}_$(ime "$STR")_${I}.json"
  [ -f "$OUT" ] && return 0
  echo "  #$I  $V $P $S /$STR"
  if [ "$S" = S1 ]; then
    # S1: Lighthouse sam prazni kes i brise service worker prije svakog mjerenja
    lh "$OUT" "$(url_za "$V")/$STR" "$HEADLESS" "$@"
  else
    # S2/S3: isti Chrome profil, kes i service worker ostaju izmedju mjerenja
    lh "$OUT" "$(url_za "$V")/$STR" "$HEADLESS --user-data-dir=$(profil_za "$V")" --disable-storage-reset "$@"
  fi
}

# Priprema kesa za S2/S3: dva probna prolaza po stranici (ne ulaze u rezultate).
# U prvom prolazu verzija B instalira service worker, u drugom se on vec koristi.
zagrij() {
  local V=$1 P; P=$(profil_za "$V")
  [ -f "$P/.zagrijano" ] && return 0
  echo "== Priprema kesa za verziju $V"
  mkdir -p "$REZ/zagrijavanje"
  for krug in 1 2; do
    for STR in "${STRANICE[@]}"; do
      echo "  krug $krug  /$STR"
      lh "$REZ/zagrijavanje/${V}_$(ime "$STR")_$krug.json" "$(url_za "$V")/$STR" \
        "$HEADLESS --user-data-dir=$P" --disable-storage-reset $MOB_4G
    done
  done
  local SW="$P/Default/Service Worker/ScriptCache"
  if [ "$V" = B ] && [ ! -d "$SW" ]; then
    echo "GRESKA: verzija B nema registrovan service worker u profilu ($SW). Provjeri adresu B."; exit 1
  fi
  if [ "$V" = A ] && [ -d "$SW" ]; then
    echo "GRESKA: verzija A ima service worker - nije build sa NG_CONFIG=nopwa. Provjeri adresu A."; exit 1
  fi
  touch "$P/.zagrijano"
}

# Provjera adresa prije pocetka
for V in A B; do
  URL="$(url_za "$V")/"
  KOD=$(curl -sS -o /dev/null -w '%{http_code}' "$URL")
  if [ "$KOD" != 200 ]; then echo "GRESKA: $URL vraca $KOD (ocekivano 200)."; exit 1; fi
done

# Verzije A i B se smjenjuju u svakom ponavljanju, da promjene brzine servera
# i mreze tokom dana podjednako uticu na obje verzije.
echo "== S1: prvo ucitavanje (prazan kes)"
for I in $(seq 1 "$N"); do
  for STR in "${STRANICE[@]}"; do
    for V in A B; do
      mjeri $V mob S1 "$STR" "$I" $MOB_4G
      mjeri $V desk S1 "$STR" "$I" $DESK
    done
  done
done

zagrij A
zagrij B

echo "== S2: ponovljeno ucitavanje i S3: ponovljeno ucitavanje na 3G"
for I in $(seq 1 "$N"); do
  for STR in "${STRANICE[@]}"; do
    for V in A B; do
      mjeri $V mob S2 "$STR" "$I" $MOB_4G
      mjeri $V desk S2 "$STR" "$I" $DESK
      mjeri $V mob S3 "$STR" "$I" $MOB_3G
    done
  done
done

echo
echo "Gotovo. Pokreni:  python3 obradi.py"
