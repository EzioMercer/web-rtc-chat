// What of the other side's came in the next second, in bytes, on the connection the manual connection's call uses.
export const arriving = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { peer } = sessions.get('manual');

  const count = async () => {
    const total = { audio: 0, video: 0 };

    (await peer.getStats()).forEach((stat) => {
      if (stat.type === 'inbound-rtp') {
        total[stat.kind] += stat.bytesReceived ?? 0;
      }
    });

    return total;
  };

  const before = await count();

  await new Promise(resolve => setTimeout(resolve, 1000));

  const after = await count();

  return { audio: after.audio - before.audio, video: after.video - before.video };
});
