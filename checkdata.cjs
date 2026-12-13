const m = require('C:/Users/hongy/coding/scioly.rocks/data/minerals.json');
console.log('MINERALS count:', m.length, 'official:', m.filter(x=>x.official).length);
console.log('MINERALS: folder===name for all official?', m.filter(x=>x.official).every(x=>x.folder===x.name));
const mf = new Set(m.map(x=>x.folder));
const mk = Object.keys(require('C:/Users/hongy/coding/scioly.rocks/data/difficulty.json').minerals);
console.log('difficulty minerals keys sample:', mk.slice(0,3));
console.log('all mineral names present as difficulty keys?', m.every(x=>mk.includes(x.name)));
console.log('all mineral folders present as difficulty keys?', [...mf].every(f=>mk.includes(f)));
const r = require('C:/Users/hongy/coding/scioly.rocks/data/rocks.json');
console.log('ROCKS count:', r.length, 'official:', r.filter(x=>x.official).length);
console.log('ROCKS: folder===name for all official?', r.filter(x=>x.official).every(x=>x.folder===x.name));
r.slice(0,8).forEach(x => console.log(JSON.stringify({name:x.name, folder:x.folder, count:x.count})));
const rf = new Set(r.map(x=>x.folder));
const rk = Object.keys(require('C:/Users/hongy/coding/scioly.rocks/data/difficulty.json').rocks);
console.log('difficulty rocks keys sample:', rk.slice(0,5));
console.log('all rock folders present as difficulty keys?', [...rf].every(f=>rk.includes(f)));
console.log('all difficulty rocks keys present as folders?', rk.every(k=>rf.has(k)));

const diff = require('C:/Users/hongy/coding/scioly.rocks/data/difficulty.json');
let mPhotoCount=0, mFolderCount=0;
for (const [k,v] of Object.entries(diff.minerals)) { mFolderCount++; mPhotoCount += Object.keys(v.photos||{}).length; }
let rPhotoCount=0, rFolderCount=0;
for (const [k,v] of Object.entries(diff.rocks)) { rFolderCount++; rPhotoCount += Object.keys(v.photos||{}).length; }
console.log('difficulty minerals folders:', mFolderCount, 'photo stats:', mPhotoCount);
console.log('difficulty rocks folders:', rFolderCount, 'photo stats:', rPhotoCount);
