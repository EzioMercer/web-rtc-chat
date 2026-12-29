# core/profile

our profile: makePicture (photo -> 256 px JPEG data URL), isPicture, isName, isPhone, isAbout, profileHash / infoHash,
PROFILE_PARTS, seesPart (the choice for everyone, isHidden, and a contact's exceptions to it, see core/privacy),
shownProfile (what a contact gets: a part they don't see as none), parseProfile (saved or in a backup), restoredParts and
restoredProfile;
phone/ (only in ProfileDialog's chunk): libphonenumber-js/mobile checks and spacing, country-flag-icons flags,
guessCountry (time zone, then language; TIMEZONE_COUNTRIES is made by scripts/make-timezones.mjs)
