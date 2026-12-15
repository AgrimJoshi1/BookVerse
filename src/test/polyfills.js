// Browser features that jsdom (the pretend browser Jest runs in) doesn't have.
import { TextDecoder, TextEncoder } from 'node:util';

globalThis.TextEncoder ??= TextEncoder;
globalThis.TextDecoder ??= TextDecoder;
window.scrollTo = () => {};
