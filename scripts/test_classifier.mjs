import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function bundleAndImport(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: 'esm',
    define: { 'import.meta.env.BASE_URL': '"./"' },
  });
  const modUrl =
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64');
  return import(modUrl);
}

// 1. Verify Arabic Signs Catalog & Word Joining
const { ARABIC_SIGNS, joinArabicLetters } = await bundleAndImport('src/data/arabicSigns.ts');

assert.equal(ARABIC_SIGNS.length, 38, 'Should have all 38 Arabic signs');
assert.equal(joinArabicLetters(['أ', 'ل', 'م']), 'ألم');
assert.equal(joinArabicLetters(['ص', 'د', 'ا', 'ع']), 'صداع');
assert.equal(joinArabicLetters(['ح', 'م', 'ى']), 'حمى');

// 2. Verify Local 3D Landmark Classifier
const { classifyArslLandmarks } = await bundleAndImport('src/ml/arslClassifier.ts');

function makeHand({
  thumb = 'curled',
  index = 'curled',
  middle = 'curled',
  ring = 'curled',
  pinky = 'curled',
}) {
  const pts = new Array(21);
  pts[0] = { x: 0.5, y: 0.8, z: 0 };

  pts[1] = { x: 0.43, y: 0.72, z: 0 };
  pts[2] = { x: 0.39, y: 0.64, z: 0 };
  if (thumb === 'up') {
    pts[3] = { x: 0.39, y: 0.52, z: 0 };
    pts[4] = { x: 0.39, y: 0.4, z: 0 };
  } else if (thumb === 'down') {
    pts[1] = { x: 0.43, y: 0.68, z: 0 };
    pts[2] = { x: 0.39, y: 0.74, z: 0 };
    pts[3] = { x: 0.39, y: 0.84, z: 0 };
    pts[4] = { x: 0.39, y: 0.95, z: 0 };
  } else if (thumb === 'side') {
    pts[3] = { x: 0.29, y: 0.62, z: 0 };
    pts[4] = { x: 0.19, y: 0.6, z: 0 };
  } else {
    pts[3] = { x: 0.47, y: 0.62, z: -0.04 };
    pts[4] = { x: 0.52, y: 0.63, z: -0.06 };
  }

  function setFinger(mcpIdx, xBase, state, spreadOffset = 0) {
    pts[mcpIdx] = { x: xBase, y: 0.55, z: 0 };
    if (state === 'up') {
      pts[mcpIdx + 1] = { x: xBase + spreadOffset * 0.3, y: 0.43, z: 0 };
      pts[mcpIdx + 2] = { x: xBase + spreadOffset * 0.6, y: 0.33, z: 0 };
      pts[mcpIdx + 3] = { x: xBase + spreadOffset, y: 0.23, z: 0 };
    } else if (state === 'horiz') {
      pts[mcpIdx + 1] = { x: xBase + 0.1, y: 0.55 + spreadOffset * 0.3, z: 0 };
      pts[mcpIdx + 2] = { x: xBase + 0.19, y: 0.55 + spreadOffset * 0.6, z: 0 };
      pts[mcpIdx + 3] = { x: xBase + 0.28, y: 0.55 + spreadOffset, z: 0 };
    } else {
      pts[mcpIdx + 1] = { x: xBase, y: 0.53, z: -0.05 };
      pts[mcpIdx + 2] = { x: xBase, y: 0.62, z: -0.06 };
      pts[mcpIdx + 3] = { x: xBase, y: 0.68, z: -0.02 };
    }
  }

  setFinger(5, 0.45, index, index === 'up' ? -0.01 : 0);
  setFinger(9, 0.5, middle, 0);
  setFinger(13, 0.55, ring, 0.01);
  setFinger(17, 0.6, pinky, 0.02);

  if (index === 'spread_up') {
    setFinger(5, 0.45, 'up', -0.1);
    setFinger(9, 0.5, 'up', -0.03);
    setFinger(13, 0.55, 'up', 0.05);
    setFinger(17, 0.6, 'up', 0.13);
  }
  if (index === 'horiz_spread') {
    setFinger(5, 0.45, 'horiz', -0.08);
    setFinger(9, 0.5, 'horiz', 0.08);
  }

  return pts;
}

const cases = [
  ['alif', makeHand({ thumb: 'up' })],
  ['alif_hamza_below', makeHand({ thumb: 'down' })],
  ['dad', makeHand({ thumb: 'side' })],
  ['ba', makeHand({ index: 'up' })],
  ['ta', makeHand({ index: 'up', middle: 'up' })],
  ['tha', makeHand({ index: 'up', middle: 'up', ring: 'up' })],
  ['lam', makeHand({ thumb: 'side', index: 'up' })],
  ['meem', makeHand({ pinky: 'up' })],
  ['lam_alif', makeHand({ index: 'up', pinky: 'up' })],
  ['al', makeHand({ thumb: 'side', index: 'up', middle: 'up' })],
  ['ya', makeHand({ thumb: 'side', pinky: 'up' })],
  ['seen', makeHand({ index: 'up', middle: 'up', ring: 'up', pinky: 'up' })],
  ['sheen', makeHand({ index: 'spread_up', middle: 'up', ring: 'up', pinky: 'up' })],
  ['ghayn', makeHand({ index: 'horiz_spread', middle: 'horiz' })],
];

for (const [expectedId, pose] of cases) {
  const preds = classifyArslLandmarks(pose, 3);
  const topIds = preds.map((p) => p.sign.id);
  assert.equal(
    preds[0].sign.id,
    expectedId,
    `Expected ${expectedId} to rank #1, got ${JSON.stringify(topIds)}`
  );
}

// 3. Verify Medical Word Dictionary Autocomplete
const { getMedicalWordSuggestions } = await bundleAndImport('src/data/medicalDictionary.ts');

assert.deepEqual(getMedicalWordSuggestions([]), []);

const sadSuggestions = getMedicalWordSuggestions(['ص']);
assert.ok(sadSuggestions.includes('صداع'));
assert.ok(sadSuggestions.includes('صدر'));
assert.ok(sadSuggestions.includes('صيدلية'));

const sadDalSuggestions = getMedicalWordSuggestions(['ص', 'د']);
assert.ok(sadDalSuggestions.includes('صداع'));
assert.ok(sadDalSuggestions.includes('صدر'));
assert.ok(!sadDalSuggestions.includes('صيدلية'));

const alifSuggestions = getMedicalWordSuggestions(['ا']);
assert.ok(alifSuggestions.includes('ألم'));
assert.ok(alifSuggestions.includes('التهاب'));

const alifHamzaSuggestions = getMedicalWordSuggestions(['أ']);
assert.equal(alifHamzaSuggestions[0], 'ألم');

const haSuggestions = getMedicalWordSuggestions(['ه']);
assert.ok(haSuggestions.includes('هبوط'));
assert.ok(haSuggestions.includes('هضم'));

assert.deepEqual(getMedicalWordSuggestions(['ض', 'ض', 'ض']), []);

console.log(`PASS: All ${cases.length} canonical Arabic sign poses & medical dictionary tests passed!`);
