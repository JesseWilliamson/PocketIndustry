import {frost} from './frost.js';
const pixels=frost();
self.postMessage(pixels,[pixels.buffer]);
