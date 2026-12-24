// The passphrase worker (see derivePassphraseKey): works out one passphrase's key away from the page.
import { answerPage } from '../../worker/answerPage.ts';
import { stretchPassphrase } from './stretchPassphrase.ts';

answerPage(stretchPassphrase);
