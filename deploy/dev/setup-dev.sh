#!/usr/bin/env bash
# Jednokratno podešavanje DEV okruženja (https://dev.privatnicasovi.me) na Hetzner serveru.
# Pokreni kao root, iz foldera u kojem su fajlovi iz deploy/dev:
#   bash setup-dev.sh
# Smije se pokrenuti ponovo (npr. poslije izmjene deploy skripte): ništa ne pravi dvaput
# i ne mijenja već napravljene tajne. Produkcijsku bazu i API ne dira; u produkcijski
# Caddyfile samo DODAJE blok za dev.privatnicasovi.me (uz backup) i radi reload bez prekida.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
[[ $EUID -eq 0 ]] || { echo 'Pokreni kao root.'; exit 1; }
for f in compose.yaml web.Caddyfile deploy-privatnicasovi-dev; do
  [[ -f "$here/$f" ]] || { echo "Nedostaje $here/$f"; exit 1; }
done

prod=/opt/privatnicasovi
dev=/opt/privatnicasovi-dev
caddy=privatnicasovi-caddy-1
db=privatnicasovi-db-1
sqlcmd=/opt/mssql-tools18/bin/sqlcmd

echo '== 1/6 Provjere'
[[ "$(docker inspect -f '{{.State.Running}}' "$caddy")" == true ]]
[[ "$(docker inspect -f '{{.State.Running}}' "$db")" == true ]]
docker network inspect privatnicasovi_default >/dev/null
command -v rsync >/dev/null || apt-get install -y rsync
command -v openssl >/dev/null
ip=$(getent ahostsv4 dev.privatnicasovi.me | awk '{print $1; exit}' || true)
if [[ "$ip" != "46.225.176.196" ]]; then
  echo "  Napomena: dev.privatnicasovi.me jos ne pokazuje na server (DNS: ${ip:-nema zapisa})."
  echo "  Sve ostalo radi; Caddy ce napraviti HTTPS sertifikat cim DNS proradi."
fi

echo '== 2/6 Folder /opt/privatnicasovi-dev i tajne'
install -d -m 700 "$dev"
install -d -m 755 "$dev/web"
install -m 644 "$here/compose.yaml" "$dev/compose.yaml"
install -m 644 "$here/web.Caddyfile" "$dev/web.Caddyfile"
[[ -f "$dev/web/index.html" ]] || echo '<!doctype html><meta charset="utf-8"><title>Dev</title><p>Dev okruzenje jos nije objavljeno.</p>' > "$dev/web/index.html"
touch "$dev/.env"; chmod 600 "$dev/.env"
dodaj_tajnu() { grep -q "^$1=" "$dev/.env" || echo "$1=$2" >> "$dev/.env"; }
dodaj_tajnu DEV_DB_PASSWORD "$(openssl rand -hex 24)Aa1"
dodaj_tajnu DEV_JWT_KEY "$(openssl rand -hex 48)"
dodaj_tajnu DEV_SEED_ADMIN_PASSWORD "$(openssl rand -hex 10)Aa1"
dodaj_tajnu DEV_BASIC_PASSWORD "$(openssl rand -hex 10)"
set -a; . "$dev/.env"; set +a

echo '== 3/6 Baza appdb_dev i korisnik privatnicasovi_api_dev (vidi samo appdb_dev)'
docker exec -i -e DEVPW="$DEV_DB_PASSWORD" "$db" bash -c \
  "$sqlcmd"' -S localhost -U sa -P "${MSSQL_SA_PASSWORD:-$SA_PASSWORD}" -C -b -v DEVPW="$DEVPW"' <<'SQL'
SET NOCOUNT ON;
IF DB_ID(N'appdb_dev') IS NULL CREATE DATABASE appdb_dev;
GO
IF SUSER_ID(N'privatnicasovi_api_dev') IS NULL
    CREATE LOGIN privatnicasovi_api_dev WITH PASSWORD = N'$(DEVPW)', DEFAULT_DATABASE = appdb_dev, CHECK_POLICY = ON;
ELSE
    ALTER LOGIN privatnicasovi_api_dev WITH PASSWORD = N'$(DEVPW)';
GO
USE appdb_dev;
IF USER_ID(N'privatnicasovi_api_dev') IS NULL CREATE USER privatnicasovi_api_dev FOR LOGIN privatnicasovi_api_dev;
ALTER ROLE db_owner ADD MEMBER privatnicasovi_api_dev;
GO
SQL
# Provjera: dev korisnik smije u appdb_dev, a NE u produkcijsku appdb
pristup=$(docker exec -i -e DEVPW="$DEV_DB_PASSWORD" "$db" bash -c \
  "$sqlcmd"' -S localhost -U privatnicasovi_api_dev -P "$DEVPW" -C -b -h -1 -W' <<'SQL'
SET NOCOUNT ON;
SELECT CONCAT(HAS_DBACCESS(N'appdb'), ',', HAS_DBACCESS(N'appdb_dev'));
GO
SQL
)
pristup=$(echo "$pristup" | tr -d '[:space:]')
if [[ "$pristup" != "0,1" ]]; then
  echo "GRESKA: dev korisnik ima neocekivan pristup bazama (appdb,appdb_dev = $pristup). Prekidam."
  exit 1
fi
echo "  OK: dev korisnik vidi samo appdb_dev"

echo '== 4/6 Caddy: dev.privatnicasovi.me (lozinka za stranice, noindex)'
cf="$prod/Caddyfile"
if grep -q '# --- DEV OKRUZENJE' "$cf"; then
  echo '  Blok za dev vec postoji u Caddyfile-u, preskacem.'
else
  minor=$(docker exec "$caddy" caddy version | grep -oE 'v2\.[0-9]+' | head -1 | cut -d. -f2)
  if (( ${minor:-0} >= 8 )); then ba=basic_auth; else ba=basicauth; fi
  hash=$(docker exec "$caddy" caddy hash-password --plaintext "$DEV_BASIC_PASSWORD")
  backup="$cf.prije-dev-$(date +%Y%m%d%H%M%S)"
  cp -p "$cf" "$backup"
  # >> (dodavanje) zadržava isti fajl, pa ga Caddy kontejner odmah vidi
  cat >> "$cf" <<EOF

# --- DEV OKRUZENJE (dodao deploy/dev/setup-dev.sh) ---
dev.privatnicasovi.me {
	header X-Robots-Tag "noindex, nofollow"
	# API i SignalR bez browser lozinke: aplikacija za njih šalje svoj token za prijavu
	@api path /api/* /hubs/*
	handle @api {
		reverse_proxy api-dev:8080
	}
	handle {
		$ba {
			dev $hash
		}
		@swagger path /swagger /swagger/*
		reverse_proxy @swagger api-dev:8080
		reverse_proxy web-dev:80
	}
}
EOF
  if ! docker exec "$caddy" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
    echo '  GRESKA: novi Caddyfile nije ispravan. Vracam prethodni (produkcija nije dirana).'
    cat "$backup" > "$cf"
    docker exec "$caddy" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true
    exit 1
  fi
  docker exec "$caddy" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  echo "  OK (backup: $backup)"
fi

echo '== 5/6 Deploy skripta i sudo pravo za GitHub runner'
install -o root -g root -m 755 "$here/deploy-privatnicasovi-dev" /usr/local/sbin/deploy-privatnicasovi-dev
tmp=$(mktemp)
echo 'github-runner ALL=(root) NOPASSWD: /usr/local/sbin/deploy-privatnicasovi-dev ""' > "$tmp"
visudo -cf "$tmp" >/dev/null
install -o root -g root -m 440 "$tmp" /etc/sudoers.d/privatnicasovi-dev
rm -f "$tmp"

echo '== 6/6 Pokrecem web-dev (API se pokrece pri prvom deployu sa dev grane)'
cd "$dev"
docker compose -p privatnicasovi-dev -f compose.yaml config --quiet
docker compose -p privatnicasovi-dev -f compose.yaml up -d web-dev

cat <<EOF

=============================================================
 Dev okruzenje je podeseno.  https://dev.privatnicasovi.me
 Lozinka za stranice:   korisnik dev / $DEV_BASIC_PASSWORD
 Admin u dev aplikaciji: privatnicasovi.me@gmail.com / $DEV_SEED_ADMIN_PASSWORD
 (test nalozi: marko.petrovic@email.com ... lozinka Test123!)
 Sacuvaj ove lozinke u password manager. NE salji ih u chat i ne slikaj ovaj dio.
 Kasnije ih vidis sa:  grep -E 'BASIC|ADMIN' /opt/privatnicasovi-dev/.env
=============================================================
EOF
