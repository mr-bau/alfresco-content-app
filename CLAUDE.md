# CLAUDE.md – MRBau Alfresco Content App (ACA)

Hinweise für Claude und Entwickler zu Build und Deployment dieses Repos.

## Repository

- GitHub: `https://github.com/mr-bau/alfresco-content-app`, Arbeits-Branch: `mrbau_aca_7.1`
- Eigene Projekte: `projects/mrbau-extension`, `projects/mrbau-smarttable`, `projects/mrbau-common`
- Lokale Entwicklung (Windows): `C:\dev\alfresco\mrbau-aca71-Release\alfresco-content-app`

## Lokale Entwicklung

- Start: `npm start` (= `nx serve content-ce`)
- Build-Fehler wie `Module not found` direkt nach `git pull`/Branch-Wechsel: meist hat der laufende
  Dev-Server noch alte Dateien im Speicher. Dev-Server neu starten, falls nötig Caches löschen:
  ```powershell
  npx nx reset                              # Nx-Cache (Ordner nxcache) + Daemon
  Remove-Item -Recurse -Force .angular\cache
  npm start
  ```

## Deployment-Server

- Server: `mrdms01`, Repo-Pfad: `/srv/mrbau-alfresco/aca-code`
- Image bauen:
  ```bash
  cd /srv/mrbau-alfresco/aca-code
  sudo git pull
  docker build --no-cache -t mrbau/alfresco-content-app:latest .
  ```
- Prüfen, ob der Server den GitHub-Stand hat:
  ```bash
  sudo git fetch origin && sudo git status -sb     # kein [ahead]/[behind] = identisch
  sudo git log -1 --format='%h %ad %s' --date=iso
  ```
- Prüfen, ob der laufende Container aus diesem Stand gebaut wurde (Image-Datum vs. letzter Pull):
  ```bash
  docker ps --format '{{.Names}}\t{{.Image}}\t{{.CreatedAt}}'
  docker images --format '{{.Repository}}:{{.Tag}}\t{{.CreatedAt}}' | head
  ```
- Auf dem Server keine lokalen Änderungen committen; Änderungen lokal machen, pushen, am Server pullen.
  Notfalls lokale Server-Änderungen vor dem Pull verwerfen: `sudo git checkout <datei>`.

## Netzwerk: SSL-Interception und Firewall (wichtig!)

Der Server liegt hinter einer **SSL-Interception** (MFS / NET-Solutions EDV-Service GmbH).
Alle HTTPS-Verbindungen werden mit dem Zertifikat „MFS SSL Interception“ neu signiert.

- Das CA-Zertifikat liegt **nicht im Git**, sondern nur am Server: `cert/MFS-SSL-Interception.cer`
  (PEM-Format, gültig bis 2038). Ohne diese Datei schlägt `docker build` fehl. `cert/` nicht committen.
- Ohne das Zertifikat: `certificate verify failed` bei `apk` bzw. Fehler bei `npm install`.
- Im Dockerfile wird das Zertifikat an die CA-Liste **angehängt** (`>>`), nicht überschrieben:
  ```dockerfile
  cat /usr/local/share/ca-certificates/MFS-SSL-Interception.crt >> /etc/ssl/cert.pem
  ```
  Mit `>` wird die gesamte CA-Liste des Alpine-Images durch das eine Zertifikat ersetzt – `apk`
  schlägt dann fehl (Fix vom 25.11.2026, Commit-Vorgänger `7adbce91` hatte `>`).
- `npm install` nutzt `NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/MFS-SSL-Interception.crt`.

### Firewall verzögert Erst-Downloads

Die Firewall scannt neue Dateien beim **ersten** Abruf und hält sie zurück. Der alte `apk`-Client
bricht dabei ab, beim zweiten Versuch (Datei bereits gescannt) klappt es sofort.

Typische Symptome im Build:
- `WARNING: fetching https://dl-cdn.alpinelinux.org/...: No such file or directory`
- `ERROR: <paket>: package mentioned in index not found (try 'apk update')`
- `apk` meldet „No such file or directory“ auch bei HTTP-Fehlern/Abbrüchen – nicht wörtlich nehmen.

Abhilfe:
- Build bzw. den fehlgeschlagenen Schritt einfach **erneut ausführen**.
- Optional Retry-Schleife im Dockerfile:
  ```dockerfile
  && for i in 1 2 3 4 5; do apk update && apk upgrade && break; echo "apk retry $i"; sleep 15; done \
  ```
- Optional für npm: `npm config set fetch-retries 5 && npm config set fetch-retry-mintimeout 20000`
- Dauerhafte Lösung: NET-Solutions bitten, `dl-cdn.alpinelinux.org` und `registry.npmjs.org`
  vom Download-Scan auszunehmen.

### Fehlersuche: Dockerfile-Schritte einzeln im Container ausführen

```bash
cd /srv/mrbau-alfresco/aca-code
# Nginx-Stufe (Image läuft sonst als User 101 -> -u 0 für root)
docker run --rm -it -u 0 -v "$PWD/cert:/c:ro" --entrypoint sh nginxinc/nginx-unprivileged:1.21-alpine
# Builder-Stufe
docker run --rm -it -v "$PWD/cert:/c:ro" --entrypoint sh node:22.14.0-alpine
```
Im Container dann z. B.:
```sh
cat /c/MFS-SSL-Interception.cer >> /etc/ssl/cert.pem
apk update ; echo "exit=$?"
apk upgrade ; echo "exit=$?"
```

Erreichbarkeit vom Host aus testen (mit Interception-Zertifikat):
```bash
curl -s --cacert cert/MFS-SSL-Interception.cer -o /dev/null \
  -w '%{http_code} %{size_download} Bytes, %{time_total}s\n' <URL>
```

## Bekannte offene Punkte

- Nginx-Basis-Image `nginxinc/nginx-unprivileged:1.21-alpine` basiert auf Alpine 3.15 (EOL seit
  Ende 2023, keine Sicherheitsupdates). Auf ein aktuelles `nginx-unprivileged:<version>-alpine`
  heben und Templates/Entrypoint-Skripte (`docker/`) testen.
- `projects/mrbau-extension/tsconfig.lib.json`: `noImplicitAny` und `strictNullChecks` sind
  abgeschaltet (Workaround für Production-Build) – verdeckt Typfehler.

## Alfresco-Suche (AFTS) – Hinweis

- `TYPE:"x"` bzw. `=TYPE:"x"` findet auch alle **Untertypen** (z. B. `mrba:guarantee` →
  Haftrücklass, Deckungsrücklass, Erfüllungsgarantie). Nur exakter Typ: `EXACTTYPE:"x"`.
