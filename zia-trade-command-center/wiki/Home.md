# ZIA-TRADE RedHut Command Center

Wiki repozytorium [cieobchodzitm-lab/lazygit](https://github.com/cieobchodzitm-lab/lazygit) opisuje **izolowane środowisko Blue Team** dodane w katalogu `zia-trade-command-center/`: interaktywny dashboard 3D (OSINT & OWASP), wewnętrzny audytor kontenera oraz workflow podpisu **GPG RSA-4096**.

Kod źródłowy: [`zia-trade-command-center/README.md`](../README.md).

Te pliki są źródłem opisu wiki. GitHub Wiki (`*.wiki.git`) powstaje dopiero po utworzeniu pierwszej strony w UI repozytorium; wtedy można wypchnąć ten katalog jako wiki.

## Przeznaczenie

Środowisko jest **śledczo-edukacyjne**. Służy do:

- wizualizacji relacji OSINT i ustaleń OWASP we własnej, autoryzowanej infrastrukturze,
- odczytowego audytu hardeningu kontenera (UID, capabilities, seccomp, gniazda, `/proc`),
- podpisywania i weryfikacji integralności wydania (SHA-256 + GPG),
- lokalnej analizy z opcjonalnym modelem AI (Ollama) w sieci bez egressu.

Nie jest to pakiet ofensywny. Nie commituj sekretów, kluczy prywatnych ani passphrase.

## Mapa wiki

| Strona | Temat |
| --- | --- |
| [Szybki start](Szybki-start.md) | Python/Node lokalnie oraz Docker Compose |
| [Architektura](Architektura.md) | Frontend, audytor, sieci, hardening |
| [GPG i integralność](GPG-i-integralność.md) | RSA-4096, manifest SHA-256, fail-closed |
| [Bezpieczeństwo](Bezpieczeństwo.md) | Reverse Shell, ARTEX, Falco, nftables |

## Stos techniczny

- **UI:** React 19, Vite, TypeScript, Tailwind, Three.js  
- **API:** Python 3 (tylko biblioteka standardowa), port `8787`  
- **Runtime:** Docker (non-root `10001`, rootfs read-only, seccomp)  
- **Krypto:** GnuPG RSA-4096, SHA-256  
- **Opcjonalnie:** Ollama w sieci `internal: true`  

## Zakładki UI

Rdzeń 3D · OSINT & OWASP · Audytor Kontenera · Agent AI · GPG & Kontener · Know-How & Narzędzia
