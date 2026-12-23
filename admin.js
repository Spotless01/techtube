/* Studio — API-backed authentication, CRUD, media uploads and analytics. */
(() => {
  const {$,el,request,getVideos,categoryOf,thumb,watchURL,count,safeURL,youtubeId}=MTV;
  const TOKEN="techtubeAdminToken";
  let videos=[],editingId=null,busy=false,previewObjectURL=null,previewVersion=0;
  const token=()=>localStorage.getItem(TOKEN);
  const auth=()=>({Authorization:"Bearer "+token()});
  const jsonAuth=()=>({...auth(),"Content-Type":"application/json"});
  const form=$("videoForm");
  function showLogin(message=""){
    localStorage.removeItem(TOKEN);$("loginScreen").hidden=false;$("adminDashboard").hidden=true;$("loginError").textContent=message;
  }
  function showDashboard(){ $("loginScreen").hidden=true;$("adminDashboard").hidden=false;loadVideos(); }
  // The backend verifies JWTs on all admin write routes; this local check is only for the UI.
  function tokenIsCurrent(){
    try {const value=token();if(!value)return false;const payload=JSON.parse(atob(value.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));return Number(payload.exp)*1000>Date.now();}
    catch{return false;}
  }
  function authError(err){
    if(err.status===401||err.status===403){showLogin("Your session expired. Please sign in again.");return true;}return false;
  }
  $("passwordToggle").onclick=()=>{const p=$("adminPassword");p.type=p.type==="password"?"text":"password";$("passwordToggle").textContent=p.type==="password"?"Show":"Hide";};
  $("loginForm").onsubmit=async e=>{
    e.preventDefault();$("loginError").textContent="";$("loginBtn").disabled=true;$("loginBtn").textContent="Signing in…";
    try{
      const data=await request("/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:$("adminUsername").value.trim(),password:$("adminPassword").value})});
      if(!data.token)throw new Error("No login token was returned.");
      localStorage.setItem(TOKEN,data.token);$("adminPassword").value="";showDashboard();
    }catch(error){$("loginError").textContent=error.message||"Unable to sign in.";}
    finally{$("loginBtn").disabled=false;$("loginBtn").textContent="Sign in";}
  };
  $("logoutBtn").onclick=()=>{localStorage.removeItem(TOKEN);location.reload();};
  function updateStats(){
    $("totalVideos").textContent=count(videos.length);$("totalViews").textContent=count(videos.reduce((s,v)=>s+v.views,0));
    const top=[...videos].sort((a,b)=>b.views-a.views)[0];$("topVideo").textContent=top?.title||"No videos";$("latestUpload").textContent=videos[0]?.title||"No videos";
  }
  function renderList(){
    const q=$("adminSearch").value.trim().toLowerCase();let filtered=videos.filter(v=>[v.title,v.category,categoryOf(v.category)].join(" ").toLowerCase().includes(q));
    if($("adminSort").value==="views")filtered.sort((a,b)=>b.views-a.views);
    if($("adminSort").value==="title")filtered.sort((a,b)=>a.title.localeCompare(b.title));
    $("libraryCount").textContent=filtered.length+" of "+videos.length+" videos";
    $("videoList").replaceChildren();
    if(!filtered.length){$("videoList").append(el("p","notice","No videos match your search."));return;}
    filtered.forEach(v=>{
      const item=el("article","video-item"),info=el("div","item-info"),meta=el("div","item-meta"),actions=el("div","item-actions");
      info.append(el("h3","",v.title),el("p","",categoryOf(v.category)));
      meta.append(el("p","",[v.duration,count(v.views)+" views",v.date].filter(Boolean).join(" · ")));
      if(v.featured)meta.append(el("span","featured-label","Featured"));
      info.append(meta);
      const view=el("a","secondary-btn","Watch");view.href=watchURL(v.id);
      const edit=el("button","secondary-btn","Edit");edit.onclick=()=>editVideo(v);
      const del=el("button","secondary-btn delete-btn","Delete");del.onclick=()=>deleteVideo(v);
      actions.append(view,edit,del);item.append(thumb(v),info,actions);$("videoList").append(item);
    });
  }
  async function loadVideos(){
    $("libraryStatus").textContent="Loading videos…";
    try{videos=await getVideos();updateStats();renderList();$("libraryStatus").textContent="";}
    catch(error){$("libraryStatus").textContent="Could not load videos. ";const retry=el("button","text-link","Try again");retry.onclick=loadVideos;$("libraryStatus").append(retry);}
  }
  $("adminSearch").oninput=renderList;$("adminSort").onchange=renderList;
  function refreshPreview(){
    const version=++previewVersion;
    if(previewObjectURL){URL.revokeObjectURL(previewObjectURL);previewObjectURL=null;}
    const file=$("thumbnailFile").files[0];
    const src=file?(previewObjectURL=URL.createObjectURL(file)):safeURL($("thumbnail").value.trim());
    const wrap=$("thumbnailPreview");wrap.replaceChildren(el("span","","Thumbnail preview"));
    const yt=youtubeId($("video").value.trim());
    if(src||yt){
      const img=el("img");img.alt="Video thumbnail preview";img.onerror=()=>img.remove();img.onload=()=>{if(version===previewVersion)wrap.replaceChildren(img);};img.src=src||"https://i.ytimg.com/vi/"+yt+"/hqdefault.jpg";
    }
  }
  $("thumbnail").oninput=refreshPreview;$("thumbnailFile").onchange=refreshPreview;$("video").oninput=refreshPreview;
  function resetEditor(){
    editingId=null;form.reset();$("editorTitle").textContent="Publish a video";$("submitBtn").textContent="Publish video";$("cancelEditBtn").hidden=true;refreshPreview();
  }
  function editVideo(v){
    if(busy)return;
    editingId=v.id;form.reset();
    ["title","duration","thumbnail","video","description"].forEach(k=>$(k).value=v[k]||"");
    $("category").value=categoryOf(v.category);$("featured").checked=Boolean(v.featured);
    $("editorTitle").textContent="Edit video";$("submitBtn").textContent="Save changes";$("cancelEditBtn").hidden=false;$("formStatus").textContent="";
    refreshPreview();$("upload").scrollIntoView({block:"start"});$("title").focus({preventScroll:true});
  }
  $("cancelEditBtn").onclick=()=>{if(!busy){resetEditor();$("formStatus").textContent="";}};
  async function uploadFile(file,field,endpoint,key){
    const body=new FormData();body.append(field,file);const data=await request(endpoint,{method:"POST",headers:auth(),body});if(!data[key])throw new Error("The upload did not return a URL.");return data[key];
  }
  form.onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    if(!tokenIsCurrent()){showLogin("Your session expired. Please sign in again.");return;}
    let video=$("video").value.trim(),thumbnail=$("thumbnail").value.trim();
    const videoFile=$("videoFile").files[0], thumbnailFile=$("thumbnailFile").files[0], yt=youtubeId(video);
    if(!videoFile&&!video){$("formStatus").textContent="Add a video URL or choose a video file.";return;}
    if(!thumbnailFile&&!thumbnail&&!yt){$("formStatus").textContent="Add a thumbnail URL or choose an image.";return;}
    if((video&&!safeURL(video))||(thumbnail&&!safeURL(thumbnail))){$("formStatus").textContent="Use valid HTTP or HTTPS links.";return;}
    busy=true;$("submitBtn").disabled=true;$("cancelEditBtn").disabled=true;$("formStatus").textContent="Preparing video…";
    try{
      if(videoFile){$("formStatus").textContent="Uploading video file…";video=await uploadFile(videoFile,"videoFile","/upload-video","videoUrl");$("video").value=video;$("videoFile").value="";}
      if(thumbnailFile){$("formStatus").textContent="Uploading thumbnail…";thumbnail=await uploadFile(thumbnailFile,"thumbnailFile","/upload-thumbnail","thumbnailUrl");$("thumbnail").value=thumbnail;$("thumbnailFile").value="";}
      if(!thumbnail&&yt)thumbnail="https://i.ytimg.com/vi/"+yt+"/hqdefault.jpg";
      const title=$("title").value.trim(),duration=$("duration").value.trim(),description=$("description").value.trim();
      if(!title||!description||!duration)throw new Error("Complete the title, duration and description.");
      const body={title,category:$("category").value,duration,thumbnail,video,description,featured:$("featured").checked};
      const updating=Boolean(editingId);
      $("formStatus").textContent=updating?"Saving changes…":"Publishing video…";
      await request(updating?"/videos/"+encodeURIComponent(editingId):"/videos",{method:updating?"PUT":"POST",headers:jsonAuth(),body:JSON.stringify(body)});
      resetEditor();$("formStatus").textContent=updating?"Video updated successfully.":"Video published successfully.";await loadVideos();
    }catch(error){if(!authError(error))$("formStatus").textContent=error.message||"Could not save your video.";}
    finally{busy=false;$("submitBtn").disabled=false;$("cancelEditBtn").disabled=false;}
  };
  async function deleteVideo(v){
    if(busy||!confirm('Delete "'+v.title+'"? This cannot be undone.'))return;
    if(!tokenIsCurrent()){showLogin("Your session expired. Please sign in again.");return;}
    busy=true;$("libraryStatus").textContent="Deleting video…";
    try{await request("/videos/"+encodeURIComponent(v.id),{method:"DELETE",headers:auth()});if(editingId===v.id)resetEditor();await loadVideos();$("libraryStatus").textContent="Video deleted.";}
    catch(error){if(!authError(error))$("libraryStatus").textContent=error.message;}
    finally{busy=false;}
  }
  if(tokenIsCurrent())showDashboard();else showLogin();
})();
