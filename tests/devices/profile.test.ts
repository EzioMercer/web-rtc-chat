import { describe, expect, it } from 'vitest';
import { Permission } from '../../src/core/privacy/types.ts';
import { createPair, MINUTE, type Pair } from './harness/createPair.ts';

const INFO = { firstName: 'Anna', lastName: '', mood: '🙂', phone: '+994501234567', about: 'Paints', birthday: '' };

const { Phone, Mood } = Permission;

// What Boris has of Anna.
const theirs = ({ boris }: Pair) => boris.state.contacts.list[0];

const withProfile = async () => {
  const pair = await createPair();

  await pair.anna.finish(app => app.setInfo(INFO));
  await pair.eventually('Boris has her profile', () => theirs(pair).phone === INFO.phone, MINUTE);

  return pair;
};

describe('who sees a part of our profile', () => {
  it('all but one: it alone leaves their device, and stays away after a reload', async () => {
    const pair = await withProfile();
    const { anna } = pair;

    await anna.finish(app => app.setExceptions(Phone, [anna.chat]));
    await pair.eventually('Boris loses the number', () => !theirs(pair).phone, MINUTE);
    expect(theirs(pair)).toMatchObject({ firstName: 'Anna', mood: '🙂', about: 'Paints' });

    await anna.reload();
    await pair.connect();
    // A change tells everyone again.
    await anna.finish(app => app.setInfo({ ...INFO, about: 'Sings' }));
    await pair.eventually('Boris hears the change', () => theirs(pair).about === 'Sings', MINUTE);
    expect(theirs(pair).phone).toBeUndefined();

    await anna.finish(app => app.setExceptions(Phone, []));
    await pair.eventually('Boris has it again', () => theirs(pair).phone === INFO.phone, MINUTE);
  });

  it('nobody but one: they have it, and each choice keeps its own exceptions', async () => {
    const pair = await withProfile();
    const { anna } = pair;

    await anna.finish(app => app.setEveryoneMay(Phone, false));
    await pair.eventually('Boris loses the number', () => !theirs(pair).phone, MINUTE);
    await anna.finish(app => app.setExceptions(Phone, [anna.chat]));
    await pair.eventually('Boris has it, as the only one', () => theirs(pair).phone === INFO.phone, MINUTE);

    await anna.finish(app => app.setEveryoneMay(Phone, true));
    await anna.finish(app => app.setExceptions(Phone, [anna.chat]));
    await pair.eventually('all but Boris', () => !theirs(pair).phone, MINUTE);
    await anna.finish(app => app.setEveryoneMay(Phone, false));
    await pair.eventually('nobody but Boris', () => theirs(pair).phone === INFO.phone, MINUTE);
  });

  it('chosen while they are away: they hear it when they are back', async () => {
    const pair = await withProfile();
    const { anna, boris } = pair;

    boris.close();
    await anna.finish(app => app.setExceptions(Mood, [anna.chat]));
    await boris.open();
    expect(theirs(pair).mood).toBe('🙂');
    await pair.connect(boris);
    await pair.eventually('Boris loses the mood', () => !theirs(pair).mood, MINUTE);
  });

  it('stays so when they are added again with a new invite', async () => {
    const pair = await withProfile();
    const { anna, boris, clock } = pair;

    await anna.finish(app => app.setExceptions(Phone, [anna.chat]));
    await anna.finish(app => app.createInvite());
    boris.do(app => app.openInvite(anna.state.invites.mine?.link ?? ''));
    await boris.finish(app => app.acceptReceivedInvite('Anna', boris.chat));
    await anna.finish(app => app.acceptRequest(anna.state.invites.requests[0].id, 'Boris', anna.chat));
    await clock.pass(2_000);
    await pair.connect();
    await pair.eventually('Boris has the rest', () => theirs(pair).about === 'Paints', MINUTE);
    expect(anna.state.contacts.list).toHaveLength(1);
    expect(theirs(pair).phone).toBeUndefined();
  });
});
