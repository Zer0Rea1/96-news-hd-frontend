# Application location data

City suggestions use the Pakistan Bureau of Statistics [Census 2023 Excel tables](https://www.pbs.gov.pk/result-excel/), downloaded 6 November 2026. Exact file URLs, SHA-256 checksums and coverage are recorded in application-locations.sources.json. These are dated census urban localities, not a complete current list of villages, towns or administrative boundaries.

The previous copied city lists were removed rather than merged into the official suggestions. Table 2 national district names cross-check provincial rows; municipality suffixes and split municipality parts are normalized for display. Unambiguous district spelling/order variants are matched. Rows conflicting with newer district divisions are excluded until separately verified. City names can also be entered manually, so incomplete coverage does not block applicants. AJK and GB have manual city entry because these urban-locality tables do not cover them.

The province/district/tehsil hierarchy still comes from the reference app and needs a full current-boundary review before public launch. Confirmed corrections applied:

- Taunsa moved from KP to Punjab. [Punjab Local Government demarcation notifications](https://lgcd.punjab.gov.pk/node/889).
- The old combined Chitral entry split into Lower/Upper Chitral, with tehsils from Census 2023 Table 1. [KP Finance district formations](https://www.finance.gkp.pk/articles/about/finance-department/district-government-formations).
- Surab district added with its census tehsils and removed from Kalat's tehsil list. [Balochistan High Court district history](https://bhc.gov.pk/district-judiciary/surab/introduction/history).

No Google Maps key, live geocoding, application backend or paid service was added. Province/district/tehsil validation remains local; manually entered cities are not independently verified.
