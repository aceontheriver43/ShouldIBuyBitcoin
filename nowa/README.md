# Should I Buy Bitcoin? (wersja 2.0)

Pomaga zrozumieć, w jakiej fazie cyklu jest Bitcoin. Statyczna strona bez serwera, dane odświeżane mniej więcej co godzinę.

```
python3 nowa/scripts/build_pages.py     # strony z nowa/src
node nowa/scripts/build_home.mjs        # historia faz do pulpitu
node nowa/scripts/build_press.mjs       # poranna prasówka (raz dziennie)
python3 -m http.server 8080             # podgląd: http://localhost:8080/nowa/
```

Nie zmieniaj ręcznie `index.html`, zmieniaj `nowa/src/`. Stan prac: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md). Dalej: [ARCHITECTURE](docs/ARCHITECTURE.md), [METHODOLOGY](docs/METHODOLOGY.md), [TESTING](docs/TESTING.md), [DEPLOYMENT](docs/DEPLOYMENT.md), [ROADMAP](docs/ROADMAP.md), [AUDIT_V2](docs/AUDIT_V2.md).
