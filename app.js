/* Homepage: one persistent catalog, consistent filters, accessible navigation. */
(() => {
  const { $,el,categories,categoryOf,selectedCategory,viewLabel,watchURL,card,getVideos,setupNavigation,searchVideos,showSearchSuggestions,hideSearchSuggestions } = MTV;
  const {setMenu} = setupNavigation();
  const url = new URL(location.href);
  let currentCategory = selectedCategory(url.searchParams.get("category"));
  let currentSearch = (url.searchParams.get("search") || "").trim();
  let videos = [], heroVideos = [], heroIndex = 0, heroTimer, loaded = false, autoPaused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const search = $("searchInput"), suggestions = $("suggestionsBox");
  search.value = currentSearch;
  categories.forEach(category => {
    const button = el("button","category-chip category",category);
    button.type = "button"; button.dataset.category = category;
    document.querySelector(".browse-categories").append(button);
  });
  const filters = [...document.querySelectorAll(".category")];
  const sort=$("sortVideos"), relevance=$("relevanceOption");
  function syncSort(previousSearch=""){
    relevance.hidden=!currentSearch;relevance.disabled=!currentSearch;
    if(currentSearch && !previousSearch)sort.value="relevance";
    else if(!currentSearch && sort.value==="relevance")sort.value="latest";
  }
  syncSort();
  function syncURL() {
    const next = new URL(location.href);
    currentCategory === "All" ? next.searchParams.delete("category") : next.searchParams.set("category",currentCategory);
    currentSearch ? next.searchParams.set("search",currentSearch) : next.searchParams.delete("search");
    history.replaceState(null,"",next);
  }
  function render() {
    filters.forEach(button => {
      const active = button.dataset.category === currentCategory;
      button.classList.toggle("active",active);
      if(button.tagName === "BUTTON") button.setAttribute("aria-pressed",String(active));
      else if(active) button.setAttribute("aria-current","page"); else button.removeAttribute("aria-current");
    });
    if(!loaded) return;
    const categoryVideos=videos.filter(v=>currentCategory==="All"||categoryOf(v.category)===currentCategory);
    const filtered=searchVideos(categoryVideos,currentSearch,{rank:sort.value==="relevance"});
    if(sort.value==="popular")filtered.sort((a,b)=>b.views-a.views);
    if(sort.value==="title")filtered.sort((a,b)=>a.title.localeCompare(b.title));
    $("videoGrid").replaceChildren(...filtered.map(v=>card(v)));
    $("resultsTitle").textContent = currentSearch ? "Results for “" + currentSearch + "”" : currentCategory === "All" ? "All videos" : currentCategory;
    $("resultsCount").textContent = filtered.length + (filtered.length === 1 ? " video" : " videos");
    $("emptyState").hidden = filtered.length > 0;
    const discovering = !currentSearch && currentCategory === "All";
    $("hero").hidden = !discovering || !heroVideos.length;
    $("trendingSection").hidden = !discovering || !videos.length;
  }
  function hideSuggestions(){hideSearchSuggestions(suggestions);}
  function showSuggestions(){showSearchSuggestions(suggestions,videos,search.value);}
  function applySearch(submit=false){
    const previousSearch=currentSearch;
    currentSearch=search.value.trim();syncSort(previousSearch);
    if(currentSearch) currentCategory="All";
    render(); syncURL();
    if(submit){ hideSuggestions(); $("library").scrollIntoView({block:"start"}); }
    else showSuggestions();
  }
  search.addEventListener("input",()=>applySearch());
  $("searchForm").addEventListener("submit",e=>{ e.preventDefault(); applySearch(true); });
  document.addEventListener("click",e=>{if(!e.target.closest(".search-wrapper"))hideSuggestions();});
  search.addEventListener("keydown",e=>{if(e.key==="Escape")hideSuggestions();});
  filters.forEach(button=>button.addEventListener("click",e=>{
    e.preventDefault(); currentCategory=button.dataset.category; currentSearch=""; search.value="";syncSort();
    hideSuggestions(); setMenu(false); render(); syncURL();
  }));
  $("sortVideos").onchange=render;
  $("resetFilters").onclick=()=>{ currentCategory="All";currentSearch="";search.value="";syncSort();render();syncURL(); };
  function updateHero(index) {
    if(!heroVideos.length)return;
    heroIndex=(index+heroVideos.length)%heroVideos.length;
    const v=heroVideos[heroIndex];
    const slide=$("heroSlides"); slide.replaceChildren();
    if(v.thumbnail){ const img=el("img","hero-image");img.alt="";img.src=v.thumbnail;img.onerror=()=>img.remove();slide.append(img); }
    $("heroTitle").textContent=v.title;
    $("heroDescription").textContent=v.description || "Watch this video on MyTechVid.";
    $("heroTopic").textContent=categoryOf(v.category);
    $("heroMeta").textContent=[v.duration,viewLabel(v.views)].filter(Boolean).join(" · ");
    $("heroWatch").href=watchURL(v.id);
    [...$("heroDots").children].forEach((dot,i)=>{dot.classList.toggle("active",i===heroIndex);dot.setAttribute("aria-pressed",String(i===heroIndex));});
  }
  function pauseHero(){clearInterval(heroTimer);}
  function resumeHero(){pauseHero();if(heroVideos.length>1&&!document.hidden&&!autoPaused) heroTimer=setInterval(()=>{if(!$("hero").hidden&&!$("heroDetails").open&&!$("hero").contains(document.activeElement))updateHero(heroIndex+1);},7500);}
  function initHero(){
    const togglePause=()=>{
      $("heroPause").textContent=autoPaused?"▶":"Ⅱ";
      $("heroPause").setAttribute("aria-label",autoPaused?"Resume slideshow":"Pause slideshow");
      $("heroPause").title=autoPaused?"Resume slideshow":"Pause slideshow";
    };
    togglePause();
    $("heroPause").onclick=()=>{autoPaused=!autoPaused;togglePause();resumeHero();};
    $("heroDots").replaceChildren(...heroVideos.map((v,i)=>{const b=el("button","hero-dot");b.setAttribute("aria-label","Featured video "+(i+1));b.onclick=()=>{updateHero(i);resumeHero();};return b;}));
    $("heroPrev").onclick=()=>{updateHero(heroIndex-1);resumeHero();};
    $("heroNext").onclick=()=>{updateHero(heroIndex+1);resumeHero();};
    document.querySelector(".hero-controls").hidden=heroVideos.length<2;
    updateHero(0);resumeHero();
    $("hero").onmouseenter=pauseHero;$("hero").onmouseleave=resumeHero;
    document.addEventListener("visibilitychange",resumeHero);
    $("heroInfo").onclick=()=>{const v=heroVideos[heroIndex];$("detailsTitle").textContent=v.title;$("detailsText").textContent=v.description||"No description available.";$("detailsWatch").href=watchURL(v.id);$("heroDetails").showModal();};
    $("closeDetails").onclick=()=>$("heroDetails").close();
  }
  function renderTrending(){
    $("trendingRow").replaceChildren(...[...videos].sort((a,b)=>b.views-a.views).slice(0,8).map(v=>card(v,"trending-card")));
    $("rowPrev").onclick=()=>$("trendingRow").scrollBy({left:-Math.max(240,$("trendingRow").clientWidth*0.8),behavior:"smooth"});
    $("rowNext").onclick=()=>$("trendingRow").scrollBy({left:Math.max(240,$("trendingRow").clientWidth*0.8),behavior:"smooth"});
  }
  async function load(){
    $("catalogStatus").hidden=false;$("catalogStatus").textContent="Loading your video library…";
    try{
      videos=await getVideos();loaded=true;
      heroVideos=videos.filter(v=>v.featured).slice(0,5);
      if(!heroVideos.length)heroVideos=videos.slice(0,5);
      initHero();renderTrending();render();$("catalogStatus").hidden=true;
      if(document.activeElement===search)showSuggestions();
    }catch(error){
      $("catalogStatus").textContent="Could not load videos. The server may be waking up. ";
      const retry=el("button","text-link","Try again");retry.onclick=load;$("catalogStatus").append(retry);console.error(error);
    }
  }
  render();load();
})();
