(() => {
  const { $,el,categoryOf,viewLabel,count,watchURL,youtubeId,card,request,getVideos,setupNavigation,showSearchSuggestions,hideSearchSuggestions }=MTV;
  setupNavigation();
  const id=new URLSearchParams(location.search).get("id");
  let videos=[],selected,viewPending=false,likePending=false,countdown;
  const player=$("videoPlayer"), frame=$("youtubePlayer");
  const search=$("searchInput"), suggestions=$("suggestionsBox");
  const suggest=()=>showSearchSuggestions(suggestions,videos,search.value);
  const dismissSuggestions=()=>hideSearchSuggestions(suggestions);
  search.addEventListener("input",suggest);
  search.addEventListener("focus",suggest);
  search.addEventListener("keydown",e=>{if(e.key==="Escape")dismissSuggestions();});
  document.addEventListener("click",e=>{if(!e.target.closest(".search-wrapper"))dismissSuggestions();});
  $("searchForm").addEventListener("submit",dismissSuggestions);

  const path=()=>"/videos/"+encodeURIComponent(id);
  function sessionGet(key){try{return sessionStorage.getItem(key);}catch{return null;}}
  function sessionSet(key){try{sessionStorage.setItem(key,"true");}catch{}}
  function updateStats(){ $("videoStats").textContent=[viewLabel(selected.views),selected.date,selected.duration].filter(Boolean).join(" · "); }
  function status(text){$("actionStatus").textContent=text;}
  async function increaseView(){
    if(viewPending||sessionGet("viewed_"+id))return;
    viewPending=true;
    try{const data=await request(path()+"/view",{method:"PATCH"});selected.views=Number(data.views)||0;sessionSet("viewed_"+id);updateStats();}
    catch(error){console.error("View count:",error);}
    finally{viewPending=false;}
  }
  async function like(){
    if(likePending||sessionGet("liked_"+id))return;
    likePending=true;$("likeBtn").disabled=true;
    try{const data=await request(path()+"/like",{method:"PATCH"});$("likeCount").textContent=count(data.likes);sessionSet("liked_"+id);setLiked();}
    catch(error){status(error.message);$("likeBtn").disabled=false;}
    finally{likePending=false;}
  }
  function setLiked(){ $("likeBtn").classList.add("liked");$("likeBtn").setAttribute("aria-pressed","true");$("likeBtn").querySelector("span").textContent="Liked";$("likeBtn").disabled=true; }
  async function loadComments(){
    const list=$("commentsList");
    try{
      const data=await request(path()+"/comments");
      if(!Array.isArray(data))throw new Error("Unable to load comments");
      $("commentCount").textContent="("+data.length+")";
      list.replaceChildren();
      if(!data.length)list.append(el("p","muted","Be the first to comment."));
      [...data].reverse().forEach(c=>{
        const item=el("article","comment-item"),main=el("div","comment-main");
        const name=String(c.name||"Anonymous"),heading=el("h3","",name);
        heading.append(el("span","comment-date",c.date||""));
        main.append(heading,el("p","",c.text||""));
        item.append(el("div","comment-avatar",name.charAt(0).toUpperCase()),main);list.append(item);
      });
    }catch(error){list.textContent="Could not load comments. Please refresh to try again.";}
  }
  $("commentForm").onsubmit=async e=>{
    e.preventDefault();if(!selected)return;
    const name=$("commentName").value.trim()||"Anonymous",text=$("commentText").value.trim();
    if(!text){$("commentStatus").textContent="Please enter a comment.";return;}
    $("commentBtn").disabled=true;$("commentStatus").textContent="";
    try{await request(path()+"/comments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,text})});$("commentText").value="";await loadComments();$("commentStatus").textContent="Comment posted.";}
    catch(error){$("commentStatus").textContent=error.message;}
    finally{$("commentBtn").disabled=false;}
  };
  $("likeBtn").onclick=like;
  $("shareBtn").onclick=async()=>{
    try{
      if(navigator.share){await navigator.share({title:selected.title,url:location.href});}
      else{await navigator.clipboard.writeText(location.href);status("Video link copied.");}
    }catch(error){if(error.name!=="AbortError")status("Copy the video link from your address bar.");}
  };
  $("descriptionToggle").onclick=()=>{
    const expanded=$("videoDescription").classList.toggle("expanded");$("descriptionToggle").setAttribute("aria-expanded",String(expanded));$("descriptionToggle").textContent=expanded?"Show less":"Show more";
  };
  function renderRecommended(){
    const others=videos.filter(v=>v.id!==id);
    const same=others.filter(v=>categoryOf(v.category)===categoryOf(selected.category));
    const order=[...same,...others.filter(v=>!same.includes(v))];
    $("recommendedSection").replaceChildren();
    if(!order.length)$("recommendedSection").append(el("p","muted","More videos will appear here as they are published."));
    order.forEach(v=>{
      const a=card(v,"recommended-card");
      if(v.video&&!youtubeId(v.video)&&matchMedia("(hover:hover) and (pointer:fine)").matches&&!matchMedia("(prefers-reduced-motion:reduce)").matches){
        let timer,preview;
        a.addEventListener("mouseenter",()=>{timer=setTimeout(()=>{
          preview=el("video","preview-video");preview.muted=true;preview.loop=true;preview.playsInline=true;preview.src=v.video;a.querySelector(".thumb").append(preview);
          const current=preview;current.play().then(()=>{if(current.isConnected)current.classList.add("playing")}).catch(()=>{});
        },500)});
        a.addEventListener("mouseleave",()=>{clearTimeout(timer);if(preview){preview.pause();preview.removeAttribute("src");preview.load();preview.remove();preview=null;}});
      }
      $("recommendedSection").append(a);
    });
    return order[0];
  }
  function setupAutoplay(next){
    if(!next)return;
    const overlay=$("upNextOverlay");
    const stop=()=>{clearInterval(countdown);overlay.hidden=true;};
    player.addEventListener("ended",()=>{
      clearInterval(countdown);let seconds=5;
      $("nextThumbnail").hidden=!next.thumbnail;
      if(next.thumbnail)$("nextThumbnail").src=next.thumbnail;
      $("nextVideoTitle").textContent=next.title;$("countdownNumber").textContent=seconds;overlay.hidden=false;
      countdown=setInterval(()=>{if(--seconds<=0){stop();location.href=watchURL(next.id);}else $("countdownNumber").textContent=seconds;},1000);
    });
    $("cancelNext").onclick=stop;$("playNow").onclick=()=>{stop();location.href=watchURL(next.id);};player.addEventListener("play",stop);
  }
  function showVideo(){
    selected=videos.find(v=>v.id===id);
    if(!selected){$("watchStatus").textContent="This video is no longer available. Return to discovery to find another video.";return;}
    $("watchContent").hidden=false;$("watchStatus").hidden=true;
    $("videoTitle").textContent=selected.title;document.title=selected.title+" — MyTechVid";
    $("videoDescription").textContent=selected.description||"No description available.";
    $("videoCategory").textContent=categoryOf(selected.category);$("videoCategory").href="index.html?category="+encodeURIComponent(categoryOf(selected.category));
    $("likeCount").textContent=count(selected.likes);if(sessionGet("liked_"+id))setLiked();updateStats();
    if($("videoDescription").scrollHeight<=$("videoDescription").clientHeight)$("descriptionToggle").hidden=true;
    const yt=youtubeId(selected.video);
    const next=renderRecommended();loadComments();
    if(yt){
      frame.hidden=false;frame.src="https://www.youtube.com/embed/"+yt+"?rel=0";
      /* Preserve existing YouTube view behavior (page opened). Native playback is counted on play. */
      increaseView();
    }else if(selected.video){
      player.hidden=false;player.poster=selected.thumbnail||"";player.src=selected.video;
      player.addEventListener("play",increaseView);
      player.addEventListener("error",()=>{ $("playerStatus").hidden=false;$("playerStatus").textContent="This video could not be played. Its source may have moved or be unavailable."; });
      setupAutoplay(next);
    }else{ $("playerStatus").hidden=false;$("playerStatus").textContent="No playable video source is available."; }
  }
  async function load(){
    $("watchStatus").hidden=false;$("watchStatus").textContent="Loading video…";
    try{videos=await getVideos();showVideo();if(document.activeElement===search)suggest();}
    catch(error){$("watchStatus").textContent="Unable to load the video library. ";const retry=el("button","text-link","Try again");retry.onclick=load;$("watchStatus").append(retry);console.error(error);}
  }
  if(id)load();else $("watchStatus").textContent="Choose a video from the discovery page.";
})();
