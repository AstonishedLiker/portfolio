# GeoIP database attribution

This project bundles `GeoLite2-Country.mmdb` for offline, coarse country
lookup in the view counter. The GeoLite2 database is provided by MaxMind and
is licensed under the Creative Commons Attribution 4.0 International License.

- Product: GeoLite2 Country
- Provider: MaxMind, Inc. : https://www.maxmind.com
- License: CC BY 4.0 : https://creativecommons.org/licenses/by/4.0/

The database is used only to resolve a visitor's country at request time. IP
addresses are never stored or logged; only the resulting country is recorded.
To refresh the database, replace `GeoLite2-Country.mmdb` with a current
GeoLite2-Country download from MaxMind.
