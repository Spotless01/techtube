/* Dependency-free checks for shared data logic and homepage state transitions. */
const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
class Node {
  constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.hidden=false;this.value="";this.className="";this.textContent="";this.events={};this.attributes={};this.classList={toggle:(name,on)=>{let c=new Set(this.className.split(" "));(on===undefined?!c.has(name):on)?c.add(name):c.delete(name);this.className=[...c].join(" ");},contains:name=>this.className.split(" ").includes(name),add:name=>this.classList.toggle(name,true),remove:name=>this.classList.toggle(name,false)}}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(k,v){this.attributes[k]=v}
  removeAttribute(k){delete this.attributes[k]}
  addEventListener(k,fn){this.events[k]=fn}
  scrollIntoView(){}
  scrollBy(){}
  focus(){}
  contains(){return false}
  querySelector(){return null}
  showModal(){this.open=true}
  close(){this.open=false}
}
function fixture(data=[],address="https://site.test/index.html"){
  const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
  const nodes=Object.fromEntries([...html.matchAll(/<([a-z]+)[^>]*\sid="([^"]+)"/g)].map(([,tag,id])=>[id,new Node(tag)]));
  const chips=new Node(),hero=new Node(),controls=new Node();
  const nav=[...html.matchAll(/data-category="([^"]+)"/g)].map(([,cat])=>{const n=new Node("a");n.dataset.category=cat;return n});
  const location={href:address,search:new URL(address).search};
  let fetched=[];
  const doc={getElementById:id=>nodes[id],createElement:tag=>new Node(tag),querySelector:s=>({".browse-categories":chips,".hero-controls":controls}[s]),querySelectorAll:s=>s===".category"?[...nav,...chips.children]:[],addEventListener(){},baseURI:location.href,body:new Node(),hidden:false};
  const context=vm.createContext({document:doc,window:{},URL,URLSearchParams,Intl,location,history:{replaceState(a,b,url){location.href=String(url)}},console,matchMedia:()=>({matches:true}),fetch:async(url)=>{fetched.push(url);return {ok:true,json:async()=>data}},setInterval:()=>0,clearInterval(){}});
  vm.runInContext(fs.readFileSync(path.join(root,"shared.js"),"utf8"),context);context.MTV=context.window.MTV;
  return {context,nodes,chips,nav,fetched,api:context.MTV};
}
test("maps legacy and new categories without a migration",()=>{
  const {api}=fixture();
  for(const [value,expected] of [["AI","AI and Tech"],["Technology","AI and Tech"],["Cybersecurity","Cybersecurity and Programming"],["Programming","Cybersecurity and Programming"],["Courses and Programmes","Courses and Programmes"],["Others","Others"],["unrecognized","Others"]])assert.equal(api.categoryOf(value),expected);
  assert.equal(api.selectedCategory("All"),"All");
});
test("recognizes YouTube URL variants and refuses impostor domains",()=>{
  const {api}=fixture(),id="JstGCPsj9wg";
  for(const url of ["https://www.youtube.com/watch?v="+id+"&pp=abc","https://youtu.be/"+id,"https://www.youtube.com/shorts/"+id,"https://www.youtube.com/embed/"+id])assert.equal(api.youtubeId(url),id);
  assert.equal(api.youtubeId("https://notyoutube.com/watch?v="+id),null);
  assert.equal(api.safeURL("javascript:alert(1)"),"");
  assert.equal(api.watchURL("id & value"),"watch.html?id=id%20%26%20value");
});
test("API errors are surfaced and never marked successful",async()=>{
  const {context,api}=fixture();
  context.fetch=async()=>({ok:false,status:401,json:async()=>({message:"Invalid token"})});
  await assert.rejects(api.request("/videos"),{message:"Invalid token",status:401});
});
test("homepage retains full catalog through category and search changes",async()=>{
  const {context,nodes,chips,fetched}=fixture([
    {id:"1",title:"AI essentials",category:"AI",views:8,featured:true},
    {id:"2",title:"JavaScript basics",category:"Programming",views:5},
    {id:"3",title:"Tech news",category:"Technology",views:9},
    {id:"4",title:"Complete course",category:"Courses and Programmes",views:3},
  ]);
  vm.runInContext(fs.readFileSync(path.join(root,"app.js"),"utf8"),context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(nodes.videoGrid.children.length,4);
  const event={preventDefault(){}};
  chips.children.find(n=>n.dataset.category==="AI and Tech").events.click(event);
  assert.equal(nodes.videoGrid.children.length,2);
  nodes.searchInput.value="JavaScript";nodes.searchInput.events.input();
  assert.equal(nodes.videoGrid.children.length,1);
  nodes.searchForm.events.submit(event);
  assert.equal(nodes.videoGrid.children.length,1);
  nodes.searchInput.value="";nodes.searchInput.events.input();
  assert.equal(nodes.videoGrid.children.length,4);
  assert.equal(fetched.length,1);
});
test("keyword search finds the non-exact title shown in the recording",()=>{
  const {api}=fixture();
  const videos=[
    {id:"1",title:"Building drones",category:"AI",description:"A guide to train a robot"},
    {id:"2",title:"How to Train a Humanoid Robot",category:"AI",description:"Like and comment"},
    {id:"3",title:"Robot news",category:"AI"},
    {id:"4",title:"Train models",category:"Programming"}
  ];
  const ids=(query,options)=>Array.from(api.searchVideos(videos,query,options),v=>v.id);
  assert.deepEqual(ids("how to train a robot"),["2","1"]);
  assert.deepEqual(ids("robot train"),["2","1"]);
  assert.deepEqual(ids("HOW TO TRAIN A ROBOT!"),["2","1"]);
  assert.deepEqual(ids("humanoid rob"),["2"]);
  assert.deepEqual(ids("robot missing"),[]);
  assert.deepEqual(ids("train robot",{rank:false}),["1","2"]);
  assert.deepEqual(ids(""),["1","2","3","4"]);
});
test("search handles punctuation, technical terms and accented text",()=>{
  const {api}=fixture();
  const videos=[
    {id:"1",title:"C++ programming: a beginner's guide",category:"Programming"},
    {id:"2",title:"C# tutorial",category:"Programming"},
    {id:"3",title:"Café robot",category:"Technology"}
  ];
  assert.deepEqual(Array.from(api.searchVideos(videos,"C++"),v=>v.id),["1"]);
  assert.deepEqual(Array.from(api.searchVideos(videos,"beginner’s guide"),v=>v.id),["1"]);
  assert.deepEqual(Array.from(api.searchVideos(videos,"cafe robot"),v=>v.id),["3"]);
  assert.deepEqual(Array.from(api.searchVideos(videos,"!!!"),v=>v.id),[]);
});
test("homepage results and suggestions share ranked keyword search; clearing restores all",async()=>{
  const {context,nodes}=fixture([
    {id:"1",title:"Drones",description:"Train a robot",category:"AI"},
    {id:"2",title:"How to Train a Humanoid Robot",category:"AI"},
    {id:"3",title:"HTML basics",category:"Programming"}
  ]);
  vm.runInContext(fs.readFileSync(path.join(root,"app.js"),"utf8"),context);
  await new Promise(resolve=>setImmediate(resolve));
  nodes.searchInput.value="how to train a robot";nodes.searchInput.events.input();
  assert.equal(nodes.sortVideos.value,"relevance");
  assert.equal(nodes.videoGrid.children.length,2);
  assert.equal(nodes.videoGrid.children[0].href,"watch.html?id=2");
  assert.equal(nodes.suggestionsBox.children[0].href,"watch.html?id=2");
  nodes.searchInput.value="missing";nodes.searchInput.events.input();
  assert.equal(nodes.emptyState.hidden,false);
  assert.equal(nodes.suggestionsBox.hidden,true);
  nodes.resetFilters.onclick();
  assert.equal(nodes.sortVideos.value,"latest");
  assert.equal(nodes.videoGrid.children.length,3);
  assert.equal(nodes.emptyState.hidden,true);
});

test("a search submitted from the watch page opens ranked results",async()=>{
  const {context,nodes}=fixture([
    {id:"1",title:"Unrelated video",category:"AI"},
    {id:"2",title:"How to Train a Humanoid Robot",category:"AI"}
  ],"https://site.test/index.html?search=how+to+train+a+robot");
  vm.runInContext(fs.readFileSync(path.join(root,"app.js"),"utf8"),context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(nodes.searchInput.value,"how to train a robot");
  assert.equal(nodes.sortVideos.value,"relevance");
  assert.deepEqual(Array.from(nodes.videoGrid.children,v=>v.href),["watch.html?id=2"]);
});
