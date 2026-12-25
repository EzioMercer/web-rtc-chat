import { describe, expect, it } from 'vitest';
import { MAX_TEXT_CHARS } from '../../src/core/chat/config.ts';
import { MAX_CONTROL_CHARS } from '../../src/core/webrtc/config.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { CallAction, ControlType, MoveStep } from '../../src/core/webrtc/types.ts';
import { parseKept } from './helpers/parseKept.ts';

const parse = (value: unknown) => parseControl(JSON.stringify(value));

const SECRET = 'A'.repeat(43);
const PICTURE = 'data:image/png;base64,AAAA';
const INFO = { firstName: 'Ann', lastName: '', mood: '', phone: '', about: '', birthday: '' };

describe('parseControl', () => {
  it('drops what is not JSON, too long or not an object', () => {
    expect(parseControl('{')).toBeNull();
    expect(parseControl(42)).toBeNull();
    expect(parse(null)).toBeNull();
    expect(parse([1])).toBeNull();
    expect(parse({ t: 99 })).toBeNull();
    expect(parseControl(`{"t":0,"id":"a","text":"${'x'.repeat(MAX_CONTROL_CHARS)}"}`)).toBeNull();
  });

  it('keeps a text and only its own fields', () => {
    // A time of theirs is never sent nor believed: their message's time is when it came (see pushMessage).
    const text = { t: ControlType.Text, id: 'abc', text: 'hi', waited: 5, at: 1, replyTo: 'p.x', extra: 1 };

    expect(parseKept(text)).toEqual({
      t: ControlType.Text,
      id: 'abc',
      text: 'hi',
      replyTo: 'p.x',
    });
  });

  it('drops odd parts of a text and refuses a wrong one', () => {
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'hi', replyTo: 'a b' })).toEqual({
      t: ControlType.Text,
      id: 'abc',
      text: 'hi',
    });
    expect(parseKept({ t: ControlType.Text, id: 'a.b', text: 'hi' })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'x'.repeat(65), text: 'hi' })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 5 })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: '' })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: ' \n\t ' })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: ' a ' })).toMatchObject({ text: ' a ' });
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'x'.repeat(MAX_TEXT_CHARS + 1) })).toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'x'.repeat(MAX_TEXT_CHARS) })).not.toBeNull();
  });

  it('takes texts and captions of up to 16,384 characters', () => {
    const offer = { t: ControlType.FileOffer, id: 'f', name: 'a.txt', size: 1, mime: 'text/plain' };

    expect(MAX_TEXT_CHARS).toBe(16_384);
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'x'.repeat(16_384) })).not.toBeNull();
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'x'.repeat(16_385) })).toBeNull();
    expect(parseKept({ ...offer, caption: 'x'.repeat(16_384) })).toMatchObject({ caption: 'x'.repeat(16_384) });
    expect(parseKept({ ...offer, caption: 'x'.repeat(16_385) })).toBeNull();
  });

  it('takes a batch with its number, leaving out only the changes that are wrong', () => {
    const text = { t: ControlType.Text, id: 'abc', text: 'hi' };
    const nested = { t: ControlType.Batch, n: 2, items: [text] };
    const offer = { t: ControlType.Sdp, description: { type: 'offer', sdp: 'v=0' } };
    const pin = { t: ControlType.Pin, id: 'b' };
    const items = [{ ...text, more: 1 }, null, 5, nested, offer, { ...text, text: '' }, pin];

    expect(parse({ t: ControlType.Batch, n: 1, items, more: 1 }))
      .toEqual({ t: ControlType.Batch, n: 1, items: [text, pin] });
    expect(parse({ t: ControlType.Batch, n: 1, items: [] })).toEqual({ t: ControlType.Batch, n: 1, items: [] });

    [0, -1, 1.5, '1', undefined].forEach((n) => {
      expect(parse({ t: ControlType.Batch, n, items: [text] })).toBeNull();
      expect(parse({ t: ControlType.Ack, n })).toBeNull();
    });
    expect(parse({ t: ControlType.Batch, n: 1, items: text })).toBeNull();
    expect(parse({ t: ControlType.Ack, n: 3, id: 'x' })).toEqual({ t: ControlType.Ack, n: 3 });
  });

  it('refuses a change of the chat on its own: it only comes in a batch', () => {
    expect(parse({ t: ControlType.Text, id: 'abc', text: 'hi' })).toBeNull();
    expect(parse({ t: ControlType.Delete, id: 'abc' })).toBeNull();
    expect(parse({ t: ControlType.ChatDelete, id: 'req-1' })).toBeNull();
  });

  it('takes a delete for everyone only with a message id, and a chat delete with a request id', () => {
    expect(parseKept({ t: ControlType.Delete, id: 'abc' })).toEqual({ t: ControlType.Delete, id: 'abc' });
    expect(parseKept({ t: ControlType.Delete, id: 'abc', text: 'x' })).toEqual({ t: ControlType.Delete, id: 'abc' });
    // One of ours, by its id here.
    expect(parseKept({ t: ControlType.Delete, id: 'p.abc' })).toEqual({ t: ControlType.Delete, id: 'p.abc' });
    expect(parseKept({ t: ControlType.Delete, id: 'p.p.abc' })).toBeNull();
    expect(parseKept({ t: ControlType.Delete, id: 'x'.repeat(65) })).toBeNull();
    expect(parseKept({ t: ControlType.Delete })).toBeNull();
    expect(parseKept({ t: ControlType.ChatDelete, id: 'req-1' })).toEqual({ t: ControlType.ChatDelete, id: 'req-1' });
    expect(parseKept({ t: ControlType.ChatDelete, id: '../x' })).toBeNull();
    expect(parseKept({ t: ControlType.ChatDelete, id: 5 })).toBeNull();
  });

  it('takes only a plain yes as letting us delete their messages', () => {
    expect(parse({ t: ControlType.LetDelete, on: true, x: 1 })).toEqual({ t: ControlType.LetDelete, on: true });

    [false, 1, 'true', undefined].forEach((on) => {
      expect(parse({ t: ControlType.LetDelete, on })).toEqual({ t: ControlType.LetDelete, on: false });
    });
  });

  it('checks offers, answers and addresses', () => {
    expect(parse({ t: ControlType.Sdp, description: { type: 'offer', sdp: 'v=0', x: 1 } })).toEqual({
      t: ControlType.Sdp,
      description: { type: 'offer', sdp: 'v=0' },
    });
    expect(parse({ t: ControlType.Sdp, description: { type: 'nonsense', sdp: 'v=0' } })).toBeNull();
    expect(parse({ t: ControlType.Ice, candidate: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 } })).toEqual({
      t: ControlType.Ice,
      candidate: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 },
    });
    expect(parse({ t: ControlType.Ice, candidate: { candidate: 5 } })).toBeNull();
    expect(parse({ t: ControlType.Ice, candidate: { sdpMLineIndex: 0.5 } })).toBeNull();
  });

  it('checks call messages', () => {
    expect(parse({ t: ControlType.Call, action: CallAction.Invite, video: true })).toEqual({
      t: ControlType.Call,
      action: CallAction.Invite,
      video: true,
    });
    expect(parse({ t: ControlType.Call, action: CallAction.Invite })).toBeNull();
    expect(parse({ t: ControlType.Call, action: CallAction.State, mic: true, cam: false })).toEqual({
      t: ControlType.Call,
      action: CallAction.State,
      mic: true,
      cam: false,
      screen: false,
    });
    expect(parse({ t: ControlType.Call, action: CallAction.State, mic: 1, cam: false })).toBeNull();
    expect(parse({ t: ControlType.Call, action: CallAction.End, video: true })).toEqual({
      t: ControlType.Call,
      action: CallAction.End,
    });
    expect(parse({ t: ControlType.Call, action: 42 })).toBeNull();
  });

  it('checks the mailbox secret swap', () => {
    expect(parse({ t: ControlType.Rotate, secret: SECRET })).toEqual({ t: ControlType.Rotate, secret: SECRET });
    expect(parse({ t: ControlType.RotateDone, secret: 'short' })).toBeNull();
  });

  it('checks the steps of moving a call', () => {
    expect(parse({ t: ControlType.Move, step: MoveStep.Ready, id: 'm1', kinds: ['audio', 'video'] })).toEqual({
      t: ControlType.Move,
      step: MoveStep.Ready,
      id: 'm1',
      kinds: ['audio', 'video'],
    });
    expect(parse({ t: ControlType.Move, step: MoveStep.Ready, id: 'm1', kinds: ['screen'] })).toBeNull();
    expect(parse({ t: ControlType.Move, step: 99, id: 'm1' })).toBeNull();
    expect(parse({ t: ControlType.Move, step: MoveStep.Offer, id: 'm1', sdp: 5 })).toBeNull();
  });

  it('keeps only whether the path is the relay', () => {
    expect(parse({ t: ControlType.Route, relay: true })).toEqual({ t: ControlType.Route, relay: true });
    expect(parse({ t: ControlType.Route, relay: 'yes' })).toEqual({ t: ControlType.Route, relay: false });
  });

  it('checks profiles: a wrong part makes the whole message wrong', () => {
    expect(parse({ t: ControlType.Profile, pictureHash: 'h', infoHash: '', picture: PICTURE })).toEqual({
      t: ControlType.Profile,
      pictureHash: 'h',
      infoHash: '',
      picture: PICTURE,
    });
    expect(parse({ t: ControlType.Profile, pictureHash: 'h', infoHash: 'i', info: { ...INFO, more: 1 } })).toEqual({
      t: ControlType.Profile,
      pictureHash: 'h',
      infoHash: 'i',
      info: INFO,
    });
    expect(parse({ t: ControlType.Profile, pictureHash: 'h', infoHash: '', picture: 'data:image/svg+xml,<svg/>' }))
      .toBeNull();
    expect(parse({ t: ControlType.Profile, pictureHash: 'h', infoHash: 'i', info: { ...INFO, firstName: 5 } }))
      .toBeNull();
    expect(parse({ t: ControlType.Profile, infoHash: '' })).toBeNull();
    expect(parse({ t: ControlType.ProfileAsk, infoHash: 'i' })).toEqual({ t: ControlType.ProfileAsk, infoHash: 'i' });
    expect(parse({ t: ControlType.ProfileAsk, infoHash: 5 })).toBeNull();
  });

  it('checks locations', () => {
    const place = { lat: 40.4, lng: 49.8, accuracy: 12 };

    expect(parseKept({ t: ControlType.Location, id: 'l1', ...place, live: 60000, open: true, waited: 3 })).toEqual({
      t: ControlType.Location,
      id: 'l1',
      ...place,
      live: 60000,
      open: true,
    });
    expect(parseKept({ t: ControlType.Location, id: 'l1', ...place, open: true })).toEqual({
      t: ControlType.Location,
      id: 'l1',
      ...place,
    });
    expect(parseKept({ t: ControlType.Location, id: 'l1', lat: 91, lng: 0 })).toBeNull();
    expect(parse({ t: ControlType.LocationMove, id: 'l1', ...place, live: 5 })).toEqual({
      t: ControlType.LocationMove,
      id: 'l1',
      ...place,
    });
    expect(parseKept({ t: ControlType.LocationStop, id: 'p.l1', ...place })).toBeNull();
  });

  it('keeps the forwarded mark only as true, and refuses any other value', () => {
    const place = { lat: 40.4, lng: 49.8 };
    const file = { t: ControlType.FileOffer, id: 'f1', name: 'a.txt', size: 3, mime: 'text/plain' };

    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'hi', forwarded: true })).toEqual({
      t: ControlType.Text,
      id: 'abc',
      text: 'hi',
      forwarded: true,
    });
    expect(parseKept({ t: ControlType.Location, id: 'l1', ...place, forwarded: true })).toEqual({
      t: ControlType.Location,
      id: 'l1',
      ...place,
      forwarded: true,
    });
    expect(parseKept({ ...file, forwarded: true })).toEqual({ ...file, forwarded: true });
    // Who wrote it never travels.
    expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'hi', forwarded: true, author: 'Ann' }))
      .not.toHaveProperty('author');

    [false, 1, 'yes', null, {}].forEach((forwarded) => {
      expect(parseKept({ t: ControlType.Text, id: 'abc', text: 'hi', forwarded })).toBeNull();
      expect(parseKept({ t: ControlType.Location, id: 'l1', ...place, forwarded })).toBeNull();
      expect(parseKept({ ...file, forwarded })).toBeNull();
    });
  });
});
