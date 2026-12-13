import { useEffect, useState, useSyncExternalStore } from 'react';
import { mapStore } from '../../../core/map/mapStore.ts';
import { mapWorld } from '../../../core/map/mapWorld.ts';
import { worldValues } from '../../../core/map/worldValues.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { mapChosen } from '../../../store/settings/settingsSlice.ts';
import { MapChoice } from '../../../core/settings/types.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './MapsDialog.module.css';

type Props = {
  onBack: () => void;
  onClose: () => void;
};

// Which map the location windows show, and the saved real map: how much it takes and a way to delete it. Each choice
// says what it costs, so nothing is downloaded by surprise.
export const MapsDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const choice = useAppSelector(state => state.settings.map) ?? MapChoice.Drawn;
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const world = useSyncExternalStore(mapWorld.watch, mapWorld.progress);
  const [size, setSize] = useState<number | null>(null);

  // Read again as the world's levels come in.
  useEffect(() => {
    void mapStore.size().then(setSize, () => setSize(null));
  }, [world]);

  const clear = async () => {
    mapWorld.stop();
    await mapStore.clear().catch(() => undefined);
    setSize(0);
  };

  const options = [
    { value: MapChoice.Drawn, title: t('maps.drawn'), text: t('maps.drawnText') },
    { value: MapChoice.Real, title: t('maps.real'), text: t('maps.realText') },
  ];

  return (
    <Dialog title={t('maps.title')} onBack={onBack} onClose={onClose}>
      <fieldset className={styles.choices}>
        <legend>{t('maps.choose')}</legend>
        {options.map(option => (
          <label key={option.value} className={styles.choice}>
            <input
              type="radio"
              name="map"
              checked={option.value === choice}
              onChange={() => dispatch(mapChosen(option.value))}
            />
            <span>
              <span className={styles.title}>{option.title}</span>
              <span className={styles.text}>{option.text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className={styles.note}>{t('maps.privacy')}</p>
      <p className={styles.note}>{t('maps.searchPrivacy')}</p>
      <section className={styles.saved}>
        <p>
          {size ? t(temporary ? 'maps.savedTemporary' : 'maps.saved', { size: { bytes: size } }) : t('maps.nothing')}
        </p>
        {world !== null && world.part < 1 && choice === MapChoice.Real && (
          <p>{t('maps.world', worldValues(world))}</p>
        )}
        <p>{t('maps.unused')}</p>
        <div>
          <Button variant={ButtonVariant.Secondary} disabled={!size} onClick={() => void clear()}>
            {t('maps.clear')}
          </Button>
        </div>
      </section>
    </Dialog>
  );
};
