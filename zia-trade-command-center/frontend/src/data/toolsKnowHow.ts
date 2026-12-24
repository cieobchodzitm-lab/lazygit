import type { ToolKnowHow } from '../types';

export const TOOLS_KNOW_HOW: ToolKnowHow[] = [
  {
    id: 'owasp-zap',
    name: 'OWASP ZAP',
    vendor: 'OWASP / Checkmarx',
    category: 'OWASP / AppSec',
    level: 'Podstawowy',
    versionTag: 'DAST · najnowsza linia',
    tagline: 'Flagowy skaner dynamiczny (DAST) do wykrywania podatności aplikacji webowych i API.',
    howItWorks:
      'Działa jako proxy pośredniczące oraz crawler: przechwytuje żądania HTTP/HTTPS, buduje mapę endpointów i przeprowadza kontrolowane testy pasywne (nagłówki, ciasteczka, TLS) oraz aktywne (wstrzyknięcia, XSS, błędy autoryzacji) wyłącznie wobec autoryzowanych celów.',
    roleInZia:
      'Testowanie portalu B2B ZIA-TRADE i bramki API w środowisku staging przed każdym wydaniem produkcyjnym.',
    quickstartCmd: `# Szybki skan bazowy (tylko autoryzowany staging w izolowanej sieci!)
docker run --rm --network zia_isolated \\
  ghcr.io/zaproxy/zaproxy:stable zap-baseline.py \\
  -t http://zia-command-center:8080 -r zap-report.html`,
    safetyNote: 'Tryb aktywny uruchamiaj wyłącznie na środowiskach testowych za pisemną zgodą właściciela zasobu.',
    tags: ['DAST', 'OWASP Top 10', 'API', 'CI/CD'],
  },
  {
    id: 'amass',
    name: 'OWASP Amass',
    vendor: 'OWASP',
    category: 'OSINT',
    level: 'Średniozaawansowany',
    versionTag: 'ASM · v4',
    tagline: 'Mapowanie powierzchni ataku i pasywne rozpoznanie OSINT dla własnych domen korporacyjnych.',
    howItWorks:
      'Łączy dane z logów Certificate Transparency, rekordów DNS, BGP/ASN i źródeł publicznych, budując graf powiązań między domenami, adresami IP oraz dostawcami infrastruktury.',
    roleInZia:
      'Inwentaryzacja zapomnianych subdomen (shadow IT) i weryfikacja ekspozycji zasobów ZIA-TRADE Impact Corp.',
    quickstartCmd: `# Pasywna enumeracja subdomen (bez wysyłania pakietów do celu)
amass enum -passive -d twoja-autoryzowana-domena.example -o subdomains.txt`,
    safetyNote: 'Tryb -passive ogranicza się do danych publicznych; tryb aktywny wymaga formalnej autoryzacji.',
    tags: ['OSINT', 'DNS', 'ASN', 'Graf'],
  },
  {
    id: 'nuclei',
    name: 'Nuclei',
    vendor: 'ProjectDiscovery',
    category: 'OWASP / AppSec',
    level: 'Średniozaawansowany',
    versionTag: 'Szablony YAML',
    tagline: 'Szybki silnik weryfikacji błędów konfiguracyjnych i znanych CVE oparty o przejrzyste szablony YAML.',
    howItWorks:
      'Każda reguła jest czytelnym plikiem YAML opisującym żądanie i warunek detekcji. Dzięki temu zespoły Blue Team mogą tworzyć własne testy regresji bezpieczeństwa w kilka minut.',
    roleInZia:
      'Walidacja nagłówków HTTP, wykrywanie wystawionych paneli diagnostycznych i sprawdzanie, czy znane luki zostały skutecznie załatane.',
    quickstartCmd: `# Bezpieczna kontrola nagłówków i konfiguracji TLS na własnym hoście
nuclei -u http://127.0.0.1:8080 -t http/misconfiguration/ -severity medium,high,critical`,
    safetyNote: 'Ograniczaj zakres szablonów (-t) i prędkość (-rl), aby nie przeciążać usług produkcyjnych.',
    tags: ['YAML', 'CVE', 'Misconfig', 'Automatyzacja'],
  },
  {
    id: 'subfinder-httpx',
    name: 'Subfinder + httpx',
    vendor: 'ProjectDiscovery',
    category: 'OSINT',
    level: 'Podstawowy',
    versionTag: 'Pipeline ASM',
    tagline: 'Lekki zestaw do szybkiego wykrywania aktywnych usług HTTP, tytułów stron i konfiguracji TLS.',
    howItWorks:
      'Subfinder agreguje pasywne źródła subdomen, a httpx sprawdza, które z nich odpowiadają, zbierając kody statusu, technologie (fingerprinting), nagłówki i szczegóły certyfikatów.',
    roleInZia:
      'Codzienna aktualizacja inwentarza zewnętrznego pod zasilenie grafu 3D OSINT.',
    quickstartCmd: `# Pasywne wyszukanie i odczyt metadanych usług (autoryzowana domena)
subfinder -d twoja-domena.example -silent | httpx -title -tech-detect -status-code -tls-grab`,
    safetyNote: 'Przechowuj wyniki w repozytorium prywatnym — pełna mapa zasobów jest daną wrażliwą.',
    tags: ['OSINT', 'TLS', 'Recon', 'Pipeline'],
  },
  {
    id: 'trivy',
    name: 'Trivy',
    vendor: 'Aqua Security',
    category: 'Kontener & Runtime',
    level: 'Podstawowy',
    versionTag: 'CVE + IaC + SBOM',
    tagline: 'Wszechstronny skaner obrazów Docker, systemów plików, konfiguracji IaC i sekretów.',
    howItWorks:
      'Analizuje warstwy obrazu kontenera oraz pliki lock (npm, pip, go.mod), dopasowując wersje pakietów do aktualnej bazy CVE oraz sprawdzając Dockerfile pod kątem złych praktyk (np. USER root).',
    roleInZia:
      'Bramka bezpieczeństwa w CI/CD przed podpisaniem wydania kluczem GPG RSA-4096.',
    quickstartCmd: `# Skan obrazu kontenera oraz konfiguracji Dockerfile
trivy config ./zia-trade-command-center
trivy image --severity HIGH,CRITICAL zia-trade-command-center:latest`,
    safetyNote: 'Regularnie aktualizuj bazę podatności Trivy (w środowisku air-gapped przez podpisany mirror).',
    tags: ['Docker', 'CVE', 'IaC', 'SBOM'],
  },
  {
    id: 'syft-grype',
    name: 'Syft + Grype',
    vendor: 'Anchore',
    category: 'Kontener & Runtime',
    level: 'Średniozaawansowany',
    versionTag: 'CycloneDX / SPDX',
    tagline: 'Generowanie pełnego wykazu komponentów (SBOM) i szybkie dopasowywanie podatności.',
    howItWorks:
      'Syft kataloguje każdą bibliotekę i pakiet OS w obrazie do formatu CycloneDX lub SPDX. Grype skanuje ten plik offline bez konieczności ponownego pobierania całego obrazu.',
    roleInZia:
      'Dowód zgodności łańcucha dostaw (Supply Chain) i błyskawiczna odpowiedź na nowe CVE zero-day.',
    quickstartCmd: `# Wygeneruj SBOM i przeskanuj go pod kątem podatności
syft zia-trade-command-center:latest -o cyclonedx-json=sbom.json
grype sbom:./sbom.json --only-fixed`,
    safetyNote: 'Archiwizuj plik sbom.json razem z manifestem SHA256SUMS.txt.asc dla audytów.',
    tags: ['SBOM', 'Supply Chain', 'CycloneDX'],
  },
  {
    id: 'falco',
    name: 'Falco',
    vendor: 'CNCF',
    category: 'Kontener & Runtime',
    level: 'Zaawansowany',
    versionTag: 'eBPF Runtime Security',
    tagline: 'Czujnik czasu rzeczywistego wykrywający reverse shell, próby ARTEX i ucieczki z kontenera.',
    howItWorks:
      'Wykorzystuje eBPF / moduł jądra Linux do śledzenia wywołań systemowych (execve, openat, connect) w każdym kontenerze i dopasowuje je do reguł takich jak security/falco_rules_zia.yaml.',
    roleInZia:
      'Główna tarcza runtime w ZIA-TRADE reagująca natychmiast na nieoczekiwaną powłokę lub dostęp do ~/.gnupg.',
    quickstartCmd: `# Uruchomienie Falco z własnymi regułami ZIA-TRADE (wymaga hosta Linux z eBPF)
falco -r ./security/falco_rules_zia.yaml -o json_output=true`,
    safetyNote: 'Falco jest narzędziem wyłącznie obronnym — dostarcza alerty do SIEM lub automatyzacji izolacji.',
    tags: ['eBPF', 'Reverse Shell', 'ARTEX', 'CNCF'],
  },
  {
    id: 'semgrep',
    name: 'Semgrep',
    vendor: 'Semgrep Inc.',
    category: 'OWASP / AppSec',
    level: 'Podstawowy',
    versionTag: 'SAST · Reguły OWASP',
    tagline: 'Błyskawiczna analiza statyczna kodu źródłowego (SAST) w językach Python, Go, TS/JS.',
    howItWorks:
      'Parsuje drzewo składniowe (AST) kodu i wyszukuje niebezpieczne wzorce: wstrzyknięcia SQL/OS, brak walidacji JWT, użycie eval() lub shell=True, zanim kod trafi do kontenera.',
    roleInZia:
      'Kontrola auditor_server.py, skryptów bezpieczeństwa oraz komponentów frontendu React.',
    quickstartCmd: `# Skan bezpieczeństwa kodu backendu i frontendu
semgrep --config p/owasp-top-ten --config p/python --config p/typescript ./zia-trade-command-center`,
    safetyNote: 'Dodawaj własne reguły semgrep dla krytycznych wymagań korporacyjnych ZIA-TRADE.',
    tags: ['SAST', 'AST', 'OWASP', 'Code Review'],
  },
  {
    id: 'gitleaks',
    name: 'Gitleaks',
    vendor: 'Open Source',
    category: 'OWASP / AppSec',
    level: 'Podstawowy',
    versionTag: 'Secret Scanning',
    tagline: 'Wykrywanie przypadkowo zakomitowanych kluczy prywatnych GPG/SSH, tokenów i haseł w historii Git.',
    howItWorks:
      'Przeszukuje drzewo robocze oraz wszystkie historyczne commity, łącząc precyzyjne wyrażenia regularne z analizą entropii Shannona.',
    roleInZia:
      'Gwarancja, że imienny klucz prywatny GPG RSA-4096 nigdy nie trafi do repozytorium Git.',
    quickstartCmd: `# Skan lokalnego repozytorium bez wysyłania danych na zewnątrz
gitleaks detect --source . --redact --report-path gitleaks-report.json`,
    safetyNote: 'Zawsze używaj flagi --redact, aby raport nie zawierał jawnych wartości sekretów.',
    tags: ['Secrets', 'Git', 'Pre-commit', 'GPG'],
  },
  {
    id: 'gnupg-rsa',
    name: 'GnuPG (RSA-4096)',
    vendor: 'GNU Project',
    category: 'Kryptografia',
    level: 'Podstawowy',
    versionTag: 'OpenPGP · SHA-512',
    tagline: 'Kryptograficzne podpisywanie imienne manifestów, raportów śledczych i wydań oprogramowania.',
    howItWorks:
      'Kryptografia asymetryczna: prywatny klucz RSA-4096 (chroniony hasłem offline) tworzy podpis odłączony .asc, a każdy węzeł kontenerowy posiadający wyłącznie klucz publiczny może bezbłędnie potwierdzić autentyczność plików.',
    roleInZia:
      'Weryfikacja fail-closed plików bezpieczeństwa i konfiguracji przy każdym starcie kontenera.',
    quickstartCmd: `# Generowanie klucza i podpisanie manifestu ZIA-TRADE
./security/generate-gpg-key.sh "Twoje Imię" "ty@zia-trade.internal"
./security/sign-release.sh ty@zia-trade.internal
./security/verify-integrity.sh`,
    safetyNote: 'Zrób bezpieczny backup klucza prywatnego i certyfikatu unieważnienia (revoke) na nośniku offline.',
    tags: ['RSA-4096', 'SHA-512', 'Podpis', 'Integralność'],
  },
  {
    id: 'lynis-auditd',
    name: 'Lynis & auditd',
    vendor: 'CISOfy / Linux Audit',
    category: 'Sieć & Audyt',
    level: 'Średniozaawansowany',
    versionTag: 'Host Hardening',
    tagline: 'Głęboki audyt systemu operacyjnego hosta oraz rejestr wywołań EXECVE jądra Linux.',
    howItWorks:
      'Lynis sprawdza setki ustawień sysctl, uprawnień plików, SSH, firewalla i pakietów. auditd zapisuje niezmienny dziennik uruchomień procesów i modyfikacji plików krytycznych.',
    roleInZia:
      'Utwardzanie hosta Docker oraz zbieranie materiału dowodowego (forensics) po wykryciu incydentu.',
    quickstartCmd: `# Szybki audyt hardeningu hosta (read-only)
lynis audit system --quick
# Podgląd zdarzeń wykonania poleceń w auditd
ausearch -sc execve -ts recent`,
    safetyNote: 'Przesyłaj logi auditd do wydzielonego magazynu odpornego na modyfikację.',
    tags: ['Hardening', 'Linux', 'Forensics', 'CIS'],
  },
  {
    id: 'nftables',
    name: 'nftables (Egress Deny)',
    vendor: 'Netfilter Project',
    category: 'Sieć & Audyt',
    level: 'Zaawansowany',
    versionTag: 'Firewall jądra',
    tagline: 'Nowoczesny firewall Linux blokujący nieautoryzowane połączenia wychodzące (reverse shell / C2).',
    howItWorks:
      'Działa bezpośrednio w jądrze Linux przed opuszczeniem hosta przez pakiet. Polityka default-drop na łańcuchu output sprawia, że nawet po błędzie w aplikacji reverse shell nie uzyska połączenia z serwerem atakującego.',
    roleInZia:
      'Dostarczona reguła security/egress-firewall.nft uzupełniająca izolację internal: true w Docker Compose.',
    quickstartCmd: `# Sprawdzenie składni polityki ZIA-TRADE bez natychmiastowego włączenia (dry-run)
nft -c -f ./security/egress-firewall.nft`,
    safetyNote: 'Zawsze testuj reguły firewalla z flagą -c i zachowuj dostęp lokalny (console) przy zmianach na serwerze.',
    tags: ['Firewall', 'Egress', 'Reverse Shell', 'Zero Trust'],
  },
  {
    id: 'ollama-local',
    name: 'Ollama (Air-Gapped AI)',
    vendor: 'Ollama / Open Weights',
    category: 'AI Lokalne',
    level: 'Średniozaawansowany',
    versionTag: 'LLM Lokalny Offline',
    tagline: 'Uruchamianie otwartych modeli językowych lokalnie w sieci izolowanej bez wysyłania danych do chmury.',
    howItWorks:
      'Uruchamia skwantyzowane modele LLM wewnątrz dedykowanego kontenera w sieci internal: true. Dane śledcze OSINT i raporty incydentów nigdy nie opuszczają infrastruktury ZIA-TRADE.',
    roleInZia:
      'Opcjonalny silnik LLM podłączany przez zmienną LLM_BASE_URL=http://zia-ollama:11434 w docker-compose.yml.',
    quickstartCmd: `# Uruchomienie profilu z lokalnym AI w izolowanej sieci Docker
docker compose --profile ai up -d
# Sprawdź model wewnątrz kontenera (bez egressu)
docker exec -it zia-trade-ai-core ollama list`,
    safetyNote: 'Traktuj odpowiedzi AI jako wsparcie analityczne — zawsze weryfikuj wnioski z surowymi logami audytora.',
    tags: ['AI', 'Offline', 'Privacy', 'Docker'],
  },
];
