---
'searchkit': patch
---

A colon inside a quoted value or a range in `filters` (or in a `QueryFilter` / `QueryBoost` query rule) is no longer read as an attribute. `title:"Star Wars: A New Hope"` and `date:[2015-01-01T10:00:00 TO *]` threw `Attribute "Wars" is not defined`, and a quoted value with a configured attribute name in it, like `genre:"author: unknown"`, had that word rewritten to its field. A leading `-` (the NOT operator, `-author:John`) is no longer read as part of the attribute name either.
