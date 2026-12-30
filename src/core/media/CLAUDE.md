# core/media

Recording (startRecorder: MediaRecorder; pickRecordingType, cropToSquare, meterLevels and toWave for the waveform,
recordErrorText), measureFrame (a chosen picture's or video's own size), playOne and silenceOthers (one sound at a time), scaleDown
(draws an area of a picture at another size, in halves so nothing is lost), drawSquare (the middle of a picture with it:
the profile picture and thumb/), withImage (a picture's file, to draw from), hiddenVideo (a video to draw from: Safari
draws only what is on the screen), config.ts. thumb/: makeThumb, the small picture of a photo (in a worker) or a video in
a contact's Media, read and saved through history/loadThumb.

## smaller/: photos and videos sent in a lower resolution

Smaller or Original is chosen in the Send files window (`settings.sendSmaller`: on at first, the last choice kept).

- **What a photo becomes** (`makeSmallerPhoto`): a JPEG, its shorter side at most `SMALLER_PHOTO_SIDE`, turned the way
  it is shown. **As it is** goes: GIF and SVG and what is small already (`canBeSmaller`), one that moves (`isMoving`:
  APNG, WebP, AVIF, HEIC), is see-through (`isSeeThrough`), can't be read here, or would hardly get smaller.
- **What a video becomes** (`planVideo`, `makeSmallerVideo`): an MP4 (H.264), its shorter side at most
  `SMALLER_VIDEO_SIDE`, its sound copied, or made AAC (Opus where the browser can't). `openVideo` is the only file that
  knows Mediabunny, which opens and packs video files; the pictures are read and made by the browser's own WebCodecs.
  Without an encoder (Firefox on Android), or when it can't read these pictures or keep this sound: as it is.
- **The place is a promise** (README): both are made anew, so nothing the camera wrote (the place, the time, its name)
  is in them. Never copy anything of the file into them. A video that was to be made smaller and couldn't be, twice,
  fails (`FileError.NotSmaller`) instead of going as it was.
- **When**: the window asks `previewSmaller` what becomes of each file (`Outlook`). A photo's copy is made for that, in
  a worker (on the page where it can't run), one at a time, once per chosen File (`smallerPhoto`, `makings`), and
  sending uses the same one. A video is only looked at (its lists read, 50 to 400 ms); it is made once sent
  (`smallerVideo`), always in a worker, one at a time. `dropSmaller`: left out, or sent as it is.
- **A video is never whole in memory**: `cutPieces` cuts what is written into 1 MB pieces and the worker waits until
  the page has saved each (`askWorker`'s `hear`, `createPieceWriter`); the first piece goes last, as the MP4's start is
  written again at its end. A file made of parts (fragmented) needs no way back, but Safari doesn't play it.
- **Sent before it is made** (`FileMessage.making`, in percent; `finishSmaller`): the message joins the chat at once, so
  it keeps its place, and is offered with `making: true`: only its place, also there ("Getting ready to be sent", no
  size). Once made, `fileMade` puts in the new name, size, type and url, only then are bytes tied to it, and it is
  offered again as what it became (`fileOfferedAgain`); its bytes go after that. Until then `hasContent` says no:
  nothing to open, forward, back up or send again.
- **Not finished:** deleted meanwhile, `unfinished` stops it. The app closed: the chosen file is nowhere (it is never
  saved first, the owner's choice), so it is read back as failed (`FileError.Interrupted`, `fromStored`) and taken
  back from their side if it was offered (`withdraw`).
