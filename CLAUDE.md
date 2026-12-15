# CLAUDE.md – MRBau Alfresco Content App (ACA 7.1 Fork)

Hinweise für Claude und Entwickler. Details zu den eigenen Bibliotheken:
`projects/mrbau-extension/CLAUDE.md`, `projects/mrbau-common/CLAUDE.md`, `projects/mrbau-smarttable/CLAUDE.md`.
Eine ausführlichere Architekturbeschreibung (Englisch) steht in `.github/copilot-instructions.md`.
Das Backend (Content-Modell, Deployment, Stammdaten-DB) liegt im Ordner `mrbau-alfresco`, siehe die CLAUDE.md-Dateien dort.

## Grundregeln

- **Sprache**: Antworten und Dokumentation auf Deutsch. Code, Bezeichner, Code-Kommentare und Commit-Messages auf Englisch.
- **Unklarheiten** beim Nutzer klären, nicht raten.
- **Nicht ohne Auftrag** committen oder pushen. Die eigene Arbeit vor der Übergabe prüfen und Unsicherheiten benennen.
- **Zeilenenden**: Die Dateien haben CRLF. Beim Bearbeiten beibehalten, sonst zeigt `git diff` die ganze Datei als geändert.
- **Upstream-Code** (`app/`, `projects/aca-*`, `e2e/`, `docs/`) nur ändern, wenn es nötig ist. Eigene Logik gehört nach `projects/mrbau-*`.

## Repository und Versionierung

Dieselben Dateien werden in **git und SVN** versioniert. Beide sind gleichwertig, deshalb wird jede Änderung in **beide** committet.

- **git**: `https://github.com/mr-bau/alfresco-content-app`, Arbeits-Branch `mrbau_aca_7.1` (Upstream-Standard: `develop`).
- **SVN**: `https://mrsrv-gp-01.mrbau.local/svn/ACA7.1`. Die Working Copy ist der übergeordnete Ordner `mrbau-aca71` (enthält `alfresco-content-app/`, `todo.txt` und Bugreports).
- Neue Dateien in beiden Systemen hinzufügen (`git add` und `svn add`).
- Was wo versioniert ist, unterscheidet sich: `.git/`, `.github/` und diese `CLAUDE.md` waren bisher nur in git, `.env` (mit `BASE_URL`) nur in SVN.
- Lokale Entwicklung unter Windows: `C:\dev\alfresco\mrbau-aca71\alfresco-content-app`

## Stack (Stand package.json)

| Komponente | Version |
|---|---|
| ACA (Fork-Basis) | 7.1.0 |
| ADF (`adf-content-services`, `adf-extensions`) | 8.1.1 |
| `@alfresco/adf-core` | → **`@mrbau/adf-core` ^8.1.1-mrbau.0** (Fork mit Fix für die Anzeige von PDF-Annotationen, Umleitung über `paths` in `tsconfig.base.json`) |
| `@alfresco/js-api` | 9.1.1 |
| Angular / Material | 19.2.x |
| NgRx | 19.2.1 |
| Formly (`@ngx-formly/core`, `/material`) | ^6.3.12 |
| Nx | 20.8 / 21.3 (gemischt, siehe devDependencies) |
| Node | 22.14.0 (`.nvmrc`) |
| Sonstiges | CoreUI Angular Pro (kommerziell), PDFTron/Apryse WebViewer (`app/src/wv-resources`), pdf-lib, pdfjs-dist, ng-select, angular-split |

## Struktur

| Pfad | Inhalt |
|---|---|
| `app/` | Anwendung `content-ce` (Upstream). Einbindung der Extensions in `app/src/app/extensions.module.ts`, Kopieren von Assets und Descriptors in `app/project.json` |
| `projects/aca-content`, `aca-shared`, `aca-playwright-shared` | Upstream-Bibliotheken von ACA |
| `projects/mrbau-extension` | Haupt-Extension: Aufgaben, Belegsammlung, Dialoge, PDF, Formly |
| `projects/mrbau-smarttable` | Tabellen für Aufgaben und Dokumente (CoreUI Smart Table) |
| `projects/mrbau-common` | Gemeinsame UI-Bausteine |
| `e2e/playwright` | Upstream-E2E-Tests (nicht MRBau-spezifisch) |

- Abhängigkeiten: `mrbau-smarttable` → `mrbau-extension` → `mrbau-common` → `@alfresco/aca-shared`.
- Die Bibliotheken werden über `tsconfig.base.json` (`@mrbau/*` → `projects/*/src/public-api.ts`) direkt als Quellcode eingebunden. Für `npm start` muss nichts separat gebaut werden.
- Neue Extension-Routen und -Komponenten: in `descriptor/<name>.json` eintragen **und** in `provideExtensions({ components })` registrieren. Die IDs müssen übereinstimmen.

## Befehle und lokale Entwicklung

- Start: `npm start` (= `nx serve content-ce`). Der Proxy `/alfresco` zeigt auf `BASE_URL` aus `.env` (`app/proxy.conf.js`).
- Build: `npm run build`, Release: `npm run build.release`
- Lint einzelner Projekte: `npx nx lint @mrbau/mrbau-extension` (bzw. `@mrbau/mrbau-common`, `@mrbau/mrbau-smarttable`).
  `npm run lint` nutzt die Unix-Syntax `NODE_OPTIONS=…` und funktioniert unter Windows-cmd/PowerShell nicht.
- Tests: Die `mrbau-*`-Projekte haben kein `test`-Target (es gibt nur vereinzelte `*.spec.ts`).
- Formatierung: Prettier (`singleQuote`, `printWidth: 150`, `trailingComma: none`). Husky und lint-staged laufen beim git-Commit.

- Start: `npm start` (= `nx serve content-ce`)
- Build-Fehler wie `Module not found` direkt nach `git pull`/Branch-Wechsel: meist hat der laufende
  Dev-Server noch alte Dateien im Speicher. Dev-Server neu starten, falls nötig Caches löschen:
  ```powershell
  npx nx reset                              # Nx-Cache (Ordner nxcache) + Daemon
  Remove-Item -Recurse -Force .angular\cache
  npm start
  ```

## Fachliches

- UI-Texte auf Deutsch, je nach Fall über i18n (`assets/i18n/de.json`, `en.json`) oder direkt im Code (z. B. Formly-Labels).
- Content-Modell-Präfixe (Backend `mrbau-alfresco/alfresco-customisations`): `mrba:` (Archiv und Belege), `mrbt:` (Aufgaben), `foer:` (Förderungen).
- Organisationseinheiten und Gesellschaften: `projects/mrbau-extension/src/lib/json/mrbau-app-config.json`.
- Stammdaten (Lieferanten, Projekte) kommen aus der `mrbau-db-app` (`/mysql-db`).
- **Deployment-Reihenfolge bei Modelländerungen:** zuerst das ACS-Image mit dem neuen Content-Modell, dann ACA. Andernfalls lehnt ACS das Speichern unbekannter Eigenschaften ab.

### Alfresco-Suche (AFTS)

- `TYPE:"x"` bzw. `=TYPE:"x"` findet auch alle **Untertypen** (z. B. `mrba:guarantee` →
  Haftrücklass, Deckungsrücklass, Erfüllungsgarantie). Nur exakter Typ: `EXACTTYPE:"x"`.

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
- `MrbauDbService` hat den Dev-Server `mrdev01.mrbau.local` fest eingetragen.
- `README.md` von `alfresco-deployment` verweist noch auf den Branch `mrbau_aca` statt auf `mrbau_aca_7.1`.
