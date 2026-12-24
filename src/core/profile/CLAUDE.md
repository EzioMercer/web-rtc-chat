# core/profile

our profile: makePicture (photo -> 256 px JPEG data URL), isPicture, isName, isPhone, isAbout, profileHash / infoHash,
ProfilePart, isHidden and shownProfile (what contacts get: a hidden part as none), parseProfile (saved or in a backup);
phone/ (only in ProfileDialog's chunk): libphonenumber-js/mobile checks and spacing, country-flag-icons flags,
guessCountry (time zone, then language; TIMEZONE_COUNTRIES is made by scripts/make-timezones.mjs)
