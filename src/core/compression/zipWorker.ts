// The zip worker (see packFile): zips one file away from the page.
import { answerPage } from '../worker/answerPage.ts';
import { deflateBlob } from './deflateBlob.ts';

answerPage((file: Blob) => deflateBlob(file));
