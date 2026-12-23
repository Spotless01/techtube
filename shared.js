/* Shared UI, category and API helpers. Change API_URL here for local testing. */
(() => {
  const API_URL = "https://techtube-backend.onrender.com";
  const categories = ["All", "AI and Tech", "Cybersecurity and Programming", "Courses and Programmes", "Others"];
  const $ = id => document.getElementById(id);
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = String(value ?? "");
    return node;
  };
  const clean = value => String(value ?? "").trim().toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ");
  function categoryOf(value) {
    const name = clean(value);
    if (!name || name === "all" || name === "others" || name === "other") return "Others";
    if (/course|programme|programs|tutorial|training|education|certification/.test(name)) return categories[3];
    if (/cyber|security|programming|cod(e|ing)|development|javascript|python|software/.test(name)) return categories[2];
    if (/\bai\b|artificial intelligence|tech|machine learning|robotics|startup|innovation/.test(name)) return categories[1];
    return categories[4];
  }
  function selectedCategory(value) {
    return !value || clean(value) === "all" ? "All" : categoryOf(value);
  }
  /* Keyword search: all meaningful words must match; title matches rank first.
     Punctuation, accents, case and word order do not need to be identical. */
  const searchWords = value => String(value ?? "").normalize("NFKD")
    .replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g,"").replace(/&/g," and ")
    .match(/[\p{L}\p{N}]+(?:[+#]+)?/gu) || [];
  const commonSearchWords = new Set(["a","an","the","how","to","of","and","in","on","for","with","is","are","what"]);
  function searchVideos(videos, query, {rank=true}={}) {
    if (!String(query ?? "").trim()) return [...videos];
    const words = searchWords(query);
    if (!words.length) return [];
    const meaningful = words.filter(word => !commonSearchWords.has(word));
    const terms = [...new Set(meaningful.length ? meaningful : words)];
    const phrase = words.join(" ");
    const quality = (tokens, term) => tokens.includes(term) ? 2 :
      term.length >= 2 && tokens.some(word => word.startsWith(term)) ? 1 : 0;
    const matches = [];
    videos.forEach((video,index) => {
      const title = searchWords(video.title);
      const category = searchWords([video.category,categoryOf(video.category)].join(" "));
      const description = searchWords(video.description);
      let score=0;
      for (const term of terms) {
        const t=quality(title,term), c=quality(category,term), d=quality(description,term);
        if (!t && !c && !d) return;
        score += t*12 + c*4 + d*2;
      }
      const titlePhrase=title.join(" ");
      if(titlePhrase===phrase)score+=120;
      else if(titlePhrase.includes(phrase))score+=50;
      matches.push({video,index,score});
    });
    if(rank)matches.sort((a,b)=>b.score-a.score || a.index-b.index);
    return matches.map(result=>result.video);
  }
  function hideSearchSuggestions(box) {
    box.hidden=true;box.replaceChildren();
  }
  function showSearchSuggestions(box,videos,query) {
    hideSearchSuggestions(box);
    if(!String(query ?? "").trim())return;
    const hits=searchVideos(videos,query).slice(0,6);
    hits.forEach(video=>{
      const a=el("a","suggestion-item",video.title);a.href=watchURL(video.id);box.append(a);
    });
    box.hidden=!hits.length;
  }
  function safeURL(value) {
    if (!value) return "";
    try {
      const url = new URL(value, document.baseURI);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  }
  function youtubeId(value) {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      let id = "";
      if (host === "youtu.be" || host === "www.youtu.be") id = url.pathname.split("/")[1];
      else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
        id = url.searchParams.get("v") || (/^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split("/")[2] : "");
      }
      return /^[\w-]{11}$/.test(id || "") ? id : null;
    } catch { return null; }
  }
  const formatViews = n => new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:1}).format(Number(n) || 0);
  const viewLabel = n => formatViews(n) + (Number(n) === 1 ? " view" : " views");
  const watchURL = id => "watch.html?id=" + encodeURIComponent(id);
  const count = n => new Intl.NumberFormat("en").format(Number(n) || 0);
  function normalizeVideo(v) {
    return {...v, id:String(v.id ?? v._id ?? ""), title:String(v.title || "Untitled video"), description:String(v.description || ""), category:String(v.category || "Others"), views:Number(v.views)||0, likes:Number(v.likes)||0, thumbnail:safeURL(v.thumbnail) || (youtubeId(v.video) ? "https://i.ytimg.com/vi/" + youtubeId(v.video) + "/hqdefault.jpg" : ""), video:safeURL(v.video)};
  }
  async function request(path, options = {}) {
    const response = await fetch(API_URL + path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const err = new Error(data?.message || "Request failed (" + response.status + "). Please try again.");
      err.status = response.status;
      throw err;
    }
    if (data === null) throw new Error("The server returned an unexpected response.");
    return data;
  }
  async function getVideos() {
    const data = await request("/videos");
    if (!Array.isArray(data)) throw new Error("The video catalog could not be loaded.");
    return data.map(normalizeVideo).filter(v => v.id);
  }
  function thumb(video, {lazy=true} = {}) {
    const wrap = el("div", "thumb");
    const fallback = el("span", "thumb-fallback", "▶");
    fallback.setAttribute("aria-hidden", "true");
    wrap.append(fallback);
    if (video.thumbnail) {
      const img = el("img", "thumbnail");
      img.alt = "";
      img.loading = lazy ? "lazy" : "eager";
      img.decoding = "async";
      img.onerror = () => img.remove();
      img.src = video.thumbnail;
      wrap.append(img);
    }
    if (video.duration) wrap.append(el("span","duration-badge",video.duration));
    return wrap;
  }
  function card(video, cls = "") {
    const anchor = el("a", "video-card " + cls);
    anchor.href = watchURL(video.id);
    const image = thumb(video);
    const play = el("span", "card-play", "▶");
    play.setAttribute("aria-hidden", "true");
    image.append(play);
    const info = el("div","card-info");
    info.append(el("span","card-category",categoryOf(video.category)), el("h3","card-title",video.title), el("p","card-meta",viewLabel(video.views) + (video.date ? " · " + video.date : "")));
    anchor.append(image,info);
    return anchor;
  }
  function setupNavigation() {
    const sidebar = $("sidebar");
    const menu = $("menuToggle");
    const overlay = $("sidebarOverlay");
    const profile = $("profilePanel");
    const profileOverlay = $("profileOverlay");
    const profileToggle = $("profileToggle");
    let previousFocus;
    const setMenu = open => {
      sidebar?.classList.toggle("active",open);
      overlay?.classList.toggle("active",open);
      menu?.setAttribute("aria-expanded",String(open));
      document.body.classList.toggle("menu-open",open);
      if (open) sidebar?.querySelector("a,button")?.focus();
    };
    const closeProfile = () => {
      profile?.classList.remove("active");
      profileOverlay?.classList.remove("active");
      profile?.setAttribute("inert","");
      profileToggle?.setAttribute("aria-expanded","false");
      document.body.classList.remove("panel-open");
      previousFocus?.focus();
    };
    const mobileNav=matchMedia("(max-width: 850px)");
    mobileNav.addEventListener?.("change",e=>{if(!e.matches)setMenu(false);});
    menu?.addEventListener("click", () => setMenu(!sidebar.classList.contains("active")));
    overlay?.addEventListener("click", () => { setMenu(false); menu?.focus(); });
    profileToggle?.addEventListener("click", () => {
      previousFocus = document.activeElement;
      setMenu(false); profile?.classList.add("active"); profile?.removeAttribute("inert");
      profileOverlay?.classList.add("active");
      profileToggle.setAttribute("aria-expanded","true");
      document.body.classList.add("panel-open");
      $("closeProfile")?.focus();
    });
    $("closeProfile")?.addEventListener("click",closeProfile);
    profileOverlay?.addEventListener("click",closeProfile);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (profile?.classList.contains("active")) closeProfile();
        else if (sidebar?.classList.contains("active")) { setMenu(false); menu?.focus(); }
      }
      if (e.key === "Tab" && profile?.classList.contains("active")) {
        const focusables = [...profile.querySelectorAll("button,input:not([type=hidden]),textarea,a")];
        if(e.shiftKey && document.activeElement === focusables[0]) { e.preventDefault(); focusables.at(-1)?.focus(); }
        else if(!e.shiftKey && document.activeElement === focusables.at(-1)) { e.preventDefault(); focusables[0]?.focus(); }
      }
    });
    return {setMenu};
  }
  window.MTV = {API_URL,categories,$,el,categoryOf,selectedCategory,safeURL,youtubeId,formatViews,viewLabel,count,watchURL,searchVideos,showSearchSuggestions,hideSearchSuggestions,request,getVideos,thumb,card,setupNavigation};
})();
