---
'searchkit': patch
---

Search no longer throws when a list item in a hit is missing part of a highlighted field's path. With `highlight_attributes: ['school.skills.name']`, a hit that matched on that field but also had a `school` item without `skills` made the whole search fail (#1413)
