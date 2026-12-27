# core/media

Recording (startRecorder: MediaRecorder; pickRecordingType, cropToSquare, meterLevels and toWave for the waveform,
recordErrorText), measureFrame (a chosen picture's or video's own size), playOne (one sound at a time), scaleDown
(draws an area of a picture at another size, in halves so nothing is lost: also the profile picture), config.ts.

## smaller/: photos sent in a lower resolution

Smaller or Original is chosen in the Send files window (`settings.sendSmaller`: on at first, the last choice kept).

- **What it becomes** (`makeSmallerPhoto`): a JPEG, its shorter side at most `SMALLER_PHOTO_SIDE`, turned the way it
  is shown. It is drawn anew, so nothing the camera wrote (the place, the time) is in it: that is a promise (README),
  so never copy anything of the file into it. **As it is** goes: GIF and SVG and what is small already
  (`canBeSmaller`), one that moves (`isMoving`: APNG, WebP, AVIF, HEIC), is see-through (`isSeeThrough`), can't be
  read here, or would hardly get smaller.
- **When** (`smallerOf`): asked for by the window as it shows the file, in a worker (on the page where it can't run),
  one at a time, once per chosen File (`makings`); sending uses the same one. `dropSmaller`: left out, or sent as it
  is.
- **Sent before it is made** (`FileMessage.making`, `finishSmaller`): the message joins the chat at once, so it keeps
  its place, and is offered with `making: true`: only its place, also there ("Getting ready to be sent", no size).
  Once made, `fileMade` puts in the new name, size, type and url, only then are bytes saved, and it is offered again
  as what it became (`fileOfferedAgain`); its bytes go after that. Until then `hasContent` says no: nothing to open,
  forward, back up or send again.
- **Not finished:** deleted meanwhile, `unfinished` stops it. The app closed: the chosen file is nowhere (it is never
  saved first, the owner's choice), so it is read back as failed (`FileError.Interrupted`, `fromStored`) and taken
  back from their side if it was offered (`withdraw`).
