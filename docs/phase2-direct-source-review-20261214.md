# D1 direct publisher route verification — 2026-12-14 KST

This review does not alter approved 40 indicator definitions or authorize collection/model training. No values downloaded, no API key created, no paid service. Provider route availability is distinct from use rights, exact series definition, historical vintage and data quality.

| Approved indicators | Direct source candidate | Observed public evidence | Remaining gate |
|---|---|---|---|
| I01 M2 | https://www.federalreserve.gov/releases/h6/ | H.6 archive, monthly release and historical data | Exact seasonally adjusted level, units and definition break; release version/availability and use rights |
| I02,I03,I05,I33 | https://www.federalreserve.gov/data.htm | Board links H.4.1 download | Exact line and vintage mapping, release archive; emergency lending components |
| I07,I08,I09 | https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rate-archives | daily yield archive, CSV and XML; nominal archive from 1990; real yields separate | Same maturity and yield methodology, changes and availability; extend existing Treasury adapter rather than replace |
| I18 | https://www.bls.gov/developers/termsOfService.htm | BLS API terms, retrieval date citation | exact unemployment series ID, limits, rights and release vintage |
| I20 | https://www.federalreserve.gov/data.htm | G.17 Industrial Production release | exact series, vintage and definition |
| I34 | https://markets.newyorkfed.org/static/docs/markets-api.html | official Markets Data API; rates subject to specific terms | https://www.newyorkfed.org/markets/reference-rates-terms-of-use ; exact permissions, publication timing |

Important source transition: H.6 current release notice https://www.federalreserve.gov/releases/h6/ states Board preformatted DDP package feature retires March 31 2027 and DDP page removal July 1 2027. Do not hardwire DDP-only automation. H.6 technical definitions https://www.federalreserve.gov/releases/h6/about.htm. This is a source-path risk, not a finding that FRED use is permitted. Remaining indicators and publisher licenses require review; direct provider not automatically unrestricted. Preserve previous purpose-rights gates. No actual source data or collection changes.
