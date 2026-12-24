// Runs in the page before the app (context.addInitScript): a made-up screen to share, as asking for a real one needs a
// click and a window to choose from, and with `camera` also a camera and a microphone, where the browser has none for
// tests (WebKit).
export const madeUpMedia = (camera) => {
  // A picture that changes all the time, in one colour (`hue`), and a tone.
  const picture = (hue) => {
    const canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d');
    let count = 0;

    canvas.width = 640;
    canvas.height = 480;
    setInterval(() => {
      count += 1;
      brush.fillStyle = `hsl(${hue} 90% ${40 + (count % 20)}%)`;
      brush.fillRect(0, 0, 640, 480);
      brush.fillStyle = 'white';
      brush.fillRect((count * 9) % 600, 200, 40, 40);
    }, 40);

    return canvas.captureStream(25).getVideoTracks()[0];
  };

  const tone = () => {
    const audio = new AudioContext();
    const source = audio.createOscillator();
    const out = audio.createMediaStreamDestination();
    const volume = audio.createGain();

    volume.gain.value = 0.05;
    source.connect(volume).connect(out);
    source.start();
    void audio.resume();

    return out.stream.getAudioTracks()[0];
  };

  // On the prototype: WebKit forgets what is set on navigator.mediaDevices itself.
  if (camera) {
    MediaDevices.prototype.getUserMedia = ({ audio, video }) => Promise.resolve(new MediaStream([
      ...(audio ? [tone()] : []),
      ...(video ? [picture(200)] : []),
    ]));
  }

  MediaDevices.prototype.getDisplayMedia = () => Promise.resolve(new MediaStream([picture(20)]));
};
