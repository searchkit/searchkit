---
'searchkit': patch
---

Facet search is now case insensitive for letters outside ASCII. Typing "Ülke" or "ÉCOLE" did not find the facet values "ülke" or "école", because only a-z were matched in both cases. The facet value regex now pairs every character that has a single-character upper and lower case form.
