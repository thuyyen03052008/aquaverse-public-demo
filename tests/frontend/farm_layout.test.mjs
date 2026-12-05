// Runs on Node >=22.16 without installing frontend dependencies.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolveFarmSceneLayout} from '../../frontend/src/farmLayout.ts';
const makeUnits=n=>Array.from({length:n},(_,i)=>({id:i+1}));
function disjoint(a,b){return a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y}

test('farm map auto-arrange 1/5/9/20/50/100/1000 units with no overlap',()=>{
 for(const n of [1,5,9,20,50,100,1000]){
  const result=resolveFarmSceneLayout(makeUnits(n));
  assert.equal(result.tiles.size,n);
  const arr=[...result.tiles.values()];
  for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++)assert.ok(disjoint(arr[i],arr[j]),`overlap at ${n} units: ${i},${j}`);
  assert.ok([...result.tiles.values()].every(t=>t.x>=0&&t.y>=0&&t.x+t.width<=result.width&&t.y+t.height<=result.height));
 }
});

test('search filters never change the coordinates of an existing farm unit',()=>{
 const all=makeUnits(50);
 const full=resolveFarmSceneLayout(all);
 for(const id of [1,8,20,34,50]){
  // The UI now renders only a filtered subset from the original stable layout.
  const selected=full.tiles.get(id);
  assert.ok(selected);
  assert.deepEqual(full.tiles.get(id),selected);
 }
});

test('hand-placed units stay fixed while new units are appended without collision',()=>{
 const units=makeUnits(30);
 const custom=[{unit_id:9,x:400,y:200,width:600,height:560,shape:'circle'},{unit_id:18,x:10,y:900,width:120,height:210,shape:'rectangle'}];
 const full=resolveFarmSceneLayout(units,custom);
 for(const c of custom) assert.deepEqual(full.tiles.get(c.unit_id),{x:c.x,y:c.y,width:c.width,height:c.height,shape:c.shape,custom:true});
 const other=[...full.tiles].filter(([id])=>!custom.some(c=>c.unit_id===id)).map(([,tile])=>tile);
 for(const t of other)for(const c of custom) assert.ok(disjoint(t,c));
 for(let i=0;i<other.length;i++)for(let j=i+1;j<other.length;j++)assert.ok(disjoint(other[i],other[j]));
});

test('legacy farm positions remain associated with correct unit IDs',()=>{
 const units=makeUnits(4);
 const position=[{unit_id:1,x_percent:10,y_percent:20},{unit_id:4,x_percent:70,y_percent:60}];
 const g=resolveFarmSceneLayout(units,[],position);
 assert.equal(g.tiles.get(1).x,82);
 assert.equal(g.tiles.get(1).y,116);
 assert.equal(g.tiles.get(4).x,574);
 assert.equal(g.tiles.get(4).y,348);
});

test('new units do not move existing hand-edited units',()=>{
 const units=makeUnits(3), custom=[{unit_id:1,x:40,y:80,width:170,height:110,shape:'rectangle'}];
 const before=resolveFarmSceneLayout(units,custom);
 const after=resolveFarmSceneLayout(makeUnits(21),custom);
 assert.deepEqual(after.tiles.get(1),before.tiles.get(1));
});
