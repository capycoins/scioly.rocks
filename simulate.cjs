const fs = require('fs');
const path = require('path');
const base = 'C:/Users/hongy/coding/scioly.rocks/data';

const minerals = JSON.parse(fs.readFileSync(path.join(base, 'minerals.json'), 'utf8'));
const rocks = JSON.parse(fs.readFileSync(path.join(base, 'rocks.json'), 'utf8'));
const images = JSON.parse(fs.readFileSync(path.join(base, 'images.json'), 'utf8'));
const difficulty = JSON.parse(fs.readFileSync(path.join(base, 'difficulty.json'), 'utf8'));

function simulate(subject) {
  const records = subject === 'minerals' ? minerals.filter(m => m.official && !m.excludedByDefault) : rocks.filter(r => r.official && !r.excludedByDefault);
  const manifest = subject === 'minerals' ? images.minerals : images.rocks;
  const diff = subject === 'minerals' ? difficulty.minerals : difficulty.rocks;
  let picked = 0, nullPicked = 0;
  const tier = 'medium';
  for (let i = 0; i < 200; i++) {
    const spec = records[Math.floor(Math.random() * records.length)];
    const fEntry = manifest[spec.folder];
    const count = fEntry ? fEntry.declaredCount : spec.count;
    if (count <= 0) { nullPicked++; continue; }
    const missing = new Set(fEntry ? fEntry.missingIndexes : []);
    const oversized = new Set(fEntry ? fEntry.oversizedIndexes : []);
    let idx = null;
    if (diff[spec.folder]?.photos) {
      const tierIndexes = Object.entries(diff[spec.folder].photos)
        .filter(([,s]) => s.t === tier)
        .map(([k]) => Number(k))
        .filter((i2) => i2 >= 0 && i2 < count && !missing.has(i2) && !oversized.has(i2));
      if (tierIndexes.length > 0) idx = tierIndexes[Math.floor(Math.random() * tierIndexes.length)];
    }
    if (idx === null) {
      const r = Math.floor(Math.random() * count);
      if (missing.has(r) || oversized.has(r)) { nullPicked++; continue; }
      idx = r;
    }
    const url = subject === 'rocks' ? `https://www.scioly.rocks/rocks/${spec.folder}/${idx}.jpg` : `https://www.scioly.rocks/${spec.folder}/${idx}.jpg`;
    picked++;
  }
  console.log(`${subject}: specimens=${records.length}, picked=${picked}, nullPicked=${nullPicked}`);
  // Check count <= 0
  const zeroCount = records.filter(r => { const f = manifest[r.folder]; return ((f ? f.declaredCount : r.count) || 0) <= 0; });
  console.log(`${subject}: zero-count specimens: ${zeroCount.length}`, zeroCount.map(z => z.name).slice(0,5));
  // Check difficulty key presence by folder
  const missingDiff = records.filter(r => !diff[r.folder]);
  console.log(`${subject}: records whose folder NOT in difficulty keys: ${missingDiff.length}`, missingDiff.map(z => z.name + ' folder=' + z.folder).slice(0,8));
}

simulate('minerals');
simulate('rocks');

// Check difficulty statsAvailable
console.log('\nstatsAvailable:', difficulty.statsAvailable);
console.log('difficulty.status:', difficulty.status);

// Image URL sanity: test a couple known URLs via HEAD would need network; just print samples
console.log('\nSample URLs:');
console.log('mineral:', 'https://www.scioly.rocks/Actinolite/0.jpg');
console.log('rock:', 'https://www.scioly.rocks/rocks/Amphibolite/0.jpg');
