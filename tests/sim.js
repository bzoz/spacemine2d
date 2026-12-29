// Wspólne dla testów w node: ładuje symulację i daje te same skróty, co gra.
const path = require('path');
module.exports = async () => {
  const M = await require(path.join(__dirname, '../build/sim.js'))();
  const c = (n, r, a) => M.cwrap('most_' + n, r, a);
  const S = { M, file: c('file', 'string', ['string']), build: c('build', 'string', ['string', 'number']), layout: c('layout', 'string', []),
    get: c('get', 'number', ['string']), set: c('set', 'number', ['string', 'number']), item: c('item', 'number', ['string', 'number']),
    inject: c('inject', 'number', ['string', 'string']), faults: c('faults', 'string', ['string', 'number']),
    stick: c('stick', null, ['number', 'number', 'number', 'number']), advance: c('advance', null, ['number']),
    place: c('place', null, ['number', 'number', 'number']), posePtr: c('pose', 'number', []) };
  S.pose = () => { const p = S.posePtr() >> 3; return Array.from(M.HEAPF64.subarray(p, p + 64)); };
  return S;
};
