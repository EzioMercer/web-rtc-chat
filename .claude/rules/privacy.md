---
paths:
  - "src/core/privacy/**"
  - "src/core/profile/**"
  - "src/features/settings/PrivacyDialog/**"
  - "src/store/privacy/**"
  - "src/store/thunks/privacy/**"
  - "src/store/thunks/profile/**"
  - "src/store/thunks/seen/**"
---

# Who may

- **What our contacts see of us or do here** (`Permission`, `core/privacy`, `store/privacy`, `store/thunks/privacy`;
  Settings → Privacy): each part of our profile (`ProfilePart`: the name is first and last together), read marks,
  deleting our messages. Each is a choice for everyone, My contacts or Nobody (`everyoneMay`: `ProfileState.hidden`,
  `settings.tellSeen`, `settings.letDelete`), with contacts who are an exception to it, of each choice their own, so
  changing the choice allows nobody something by accident: `Contact.denied` (with My contacts) and `allowed` (with
  Nobody).
- **Asking and changing:** `contactMay` answers for one contact; ask it, never the setting itself. `setEveryoneMay` and
  `setExceptions` change it and do what follows only for those whose own answer changed (`changeWhoMay`): the profile
  offered again, `tellLetDelete`, `stopTelling`. Who is offline hears it when they connect. A new invite from a contact
  keeps their exceptions (`saveContact`).
- **A restore** takes a choice from the backup together with its exceptions, or neither (`restoredPermissions`: the
  parts of the profile it brings back, read marks if it turns them off, deleting never; `restoredExceptions`), and never
  allows a contact what where it comes from didn't, nor read marks to one who isn't told here.
- **One more permission:** its value at the end of `Permission`, where its choice is kept (`everyoneMay`,
  `setEveryoneMay`), what follows a change (`changeWhoMay`) and its words (`permissionTexts`).
