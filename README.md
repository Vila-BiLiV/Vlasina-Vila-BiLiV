# Vila BiLiV

## Lokalni pregled

U lokalno serversko okruženje postavi promenljivu `WEATHER_API_KEY` sa ključem za WeatherAPI.com Free plan. Iz korena projekta u PowerShell-u možeš da pokreneš:

```powershell
$env:WEATHER_API_KEY = Read-Host 'WeatherAPI.com ključ' -MaskInput
node tools/pregled.mjs
```

Otvori [lokalni pregled](http://127.0.0.1:8080). Bez ključa će forma za rezervaciju raditi, a prognoza će prikazati poruku o nedostupnosti. Ključ čuvaj u serverskom okruženju, van izvornog koda i Git repozitorijuma.

## Produkcija

Objavi Node serversku funkciju `api/vreme.mjs` na ruti `/api/vreme` istog domena kao sajt. U podešavanjima hostinga dodaj tajnu `WEATHER_API_KEY` i primeni podešavanje novim objavljivanjem.

Ruta koristi jedan zahtev za trenutno vreme i tri dana prognoze, uključujući današnji dan, uz keš od 20 minuta. Prikazani procenat padavina je veća od dostupnih vrednosti za kišu i sneg. [WeatherAPI.com dokumentacija](https://www.weatherapi.com/docs/forecast-api/)
