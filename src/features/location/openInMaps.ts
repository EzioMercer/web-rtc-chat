import { geoUrl } from '../../core/location/geoUrl.ts';
import { googleMapsUrl } from '../../core/location/googleMapsUrl.ts';
import type { GeoPoint } from '../../store/chat/types.ts';
import { isAndroid } from '../../utils/isAndroid.ts';
import { isAppleDevice } from '../../utils/isAppleDevice.ts';

// Opens a place in a maps app, the device's own way: Android's list of apps; on an iPhone, iPad or Mac (which have
// no such list) `choose` shows ours (OpenWithDialog); elsewhere Google Maps in a new tab.
export const openInMaps = (point: GeoPoint, choose: () => void) => {
  if (isAndroid()) {
    window.location.assign(geoUrl(point));
  } else if (isAppleDevice()) {
    choose();
  } else {
    window.open(googleMapsUrl(point), '_blank', 'noopener,noreferrer');
  }
};
