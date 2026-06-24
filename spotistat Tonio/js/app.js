/* =========================================================
   Spoti'stat — composant Alpine.js (thème clair, maquette)
   ========================================================= */
function composantSpotistat() {
  return {
    /* -------- état -------- */
    tracks: [],
    q: "",
    tri: { col: null, sens: 1 },
    selection: null,
    erreur: false,
    modal: null,

    COULEURS: ["#2563eb", "#3b82f6", "#06b6d4", "#0ea5e9", "#6366f1",
               "#38bdf8", "#22d3ee", "#818cf8", "#0891b2", "#f59e0b"],
    AUTRES: "#9ca3af",
    MOIS: ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"],

    couleur(i) { return this.COULEURS[i % this.COULEURS.length]; },

    /* ==================== INIT ==================== */
    async init() {
      try { this.tracks = await this.charger(); }
      catch (e) { console.error(e); this.erreur = true; return; }
      if (!Array.isArray(this.tracks) || !this.tracks.length) { this.erreur = true; return; }
      if (window.bootstrap) this.modal = new bootstrap.Modal(this.$refs.modal);
      this.$nextTick(() => this.dessinerGraphiques());
    },
    async charger() {
      try {
        const r = await fetch("data/tracks.json", { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        return await r.json();
      } catch (e) {
        if (Array.isArray(window.SPOTISTAT_DATA)) return window.SPOTISTAT_DATA;
        throw e;
      }
    },

    /* ==================== UTILITAIRES ==================== */
    artistesDe(t) { return t.artists.map(a => a.name).join(", "); },
    dureeLisible(ms) { const s = Math.round(ms/1000); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); },
    pochette(t) {
      const imgs = (t.album && t.album.images) || [];
      if (!imgs.length) return "";
      const tri = [...imgs].sort((a,b)=>a.width-b.width);
      return (tri.find(i=>i.width>=250) || tri[tri.length-1]).url;
    },
    avatar(a) { const i = (a.images||[]); return (i.find(x=>x.width>=100) || i[0] || {}).url || ""; },
    formatDate(d) {
      if (!d) return "—";
      const [y,m,j] = d.split("-");
      if (j) return `${parseInt(j,10)} ${this.MOIS[parseInt(m,10)-1]} ${y}`;
      if (m) return `${this.MOIS[parseInt(m,10)-1]} ${y}`;
      return y;
    },
    genresDe(t) { const s = new Set(); t.artists.forEach(a => (a.genres||[]).forEach(g => s.add(g))); return [...s]; },
    deezerUrl(t) { return "https://www.deezer.com/search/" + encodeURIComponent(t.name + " " + this.artistesDe(t)); },

    /* ==================== STATS ==================== */
    get nbArtistes() { const s = new Set(); this.tracks.forEach(t=>t.artists.forEach(a=>s.add(a.id))); return s.size; },
    get dureeTotale() {
      const ms = this.tracks.reduce((s,t)=>s+t.duration_ms,0);
      const min = Math.round(ms/60000), h = Math.floor(min/60);
      return h>0 ? `${h} h ${String(min%60).padStart(2,"0")} d'écoute` : `${min} min d'écoute`;
    },
    get podiumComplet() {
      const map = new Map();
      this.tracks.forEach(t => t.artists.forEach(a => {
        const e = map.get(a.id) || { nom:a.name, nb:0, followers:(a.followers&&a.followers.total)||0 };
        e.nb++; map.set(a.id, e);
      }));
      return [...map.values()].sort((x,y)=>y.nb-x.nb || y.followers-x.followers);
    },
    /* tous les genres (un comptage par morceau) */
    get genresTous() {
      const c = new Map();
      this.tracks.forEach(t => { const s=new Set(); t.artists.forEach(a=>(a.genres||[]).forEach(g=>s.add(g))); s.forEach(g=>c.set(g,(c.get(g)||0)+1)); });
      return [...c.entries()].sort((a,b)=>b[1]-a[1]).map(([nom,nb])=>({nom,nb}));
    },
    /* top 7 + « Autres » (comme la maquette) */
    get genresGraphe() {
      const tous = this.genresTous;
      const tete = tous.slice(0,7).map((g,i)=>({ nom:g.nom, nb:g.nb, couleur:this.couleur(i) }));
      const reste = tous.slice(7).reduce((s,g)=>s+g.nb,0);
      if (reste > 0) tete.push({ nom:"Autres", nb:reste, couleur:this.AUTRES });
      return tete;
    },
    /* albums uniques triés par popularité */
    get albumsPopulaires() {
      const map = new Map();
      this.tracks.forEach(t => {
        const al = t.album; if (!al || map.has(al.id)) return;
        map.set(al.id, {
          id: al.id, nom: al.name,
          artiste: (al.artists||[]).map(a=>a.name).join(", ") || this.artistesDe(t),
          cover: this.pochette(t), popularity: al.popularity || 0,
          date: this.formatDate(al.release_date), titres: al.total_tracks || 0,
          piste: t
        });
      });
      return [...map.values()].sort((a,b)=>b.popularity-a.popularity).slice(0,12);
    },

    /* ==================== TABLEAU ==================== */
    get pistesVisibles() {
      const q = this.q.trim().toLowerCase();
      let liste = this.tracks.filter(t => !q ||
        (t.name+" "+this.artistesDe(t)+" "+((t.album&&t.album.name)||"")).toLowerCase().includes(q));
      const { col, sens } = this.tri;
      if (col) {
        const val = t => col==="name" ? t.name.toLowerCase()
                       : col==="artiste" ? this.artistesDe(t).toLowerCase()
                       : ((t.album&&t.album.name)||"").toLowerCase();
        liste = [...liste].sort((a,b)=>{ const x=val(a),y=val(b); return (x<y?-1:x>y?1:0)*sens; });
      }
      return liste;
    },
    trierPar(col) { if (this.tri.col===col) this.tri.sens*=-1; else this.tri={col,sens:1}; },
    ariaSort(col) { return this.tri.col===col ? (this.tri.sens===1?"ascending":"descending") : "none"; },
    caret(col) { return this.tri.col===col ? (this.tri.sens===1?"▲":"▼") : ""; },

    /* ==================== MODALE ==================== */
    ouvrir(t) { this.selection = t; if (this.modal) this.modal.show(); },

    /* ==================== GRAPHIQUES ==================== */
    dessinerGraphiques() {
      if (!window.Chart) return;
      Chart.defaults.color = "#6b7280";
      Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
      Chart.defaults.font.size = 12;
      const GRILLE = "rgba(17,24,39,.06)";

      /* Top 10 des artistes (barres horizontales) */
      const art = this.podiumComplet.slice(0,10);
      new Chart(document.getElementById("chartArtistes"), {
        type: "bar",
        data: { labels: art.map(a=>a.nom),
          datasets: [{ data: art.map(a=>a.nb), backgroundColor:"#2563eb", hoverBackgroundColor:"#1d4ed8", borderRadius:5, maxBarThickness:22 }] },
        options: { indexAxis:"y", responsive:true, maintainAspectRatio:false,
          plugins:{ legend:{display:false},
            title:{ display:true, text:"Top 10 des artistes (nombre de morceaux)", color:"#374151", font:{size:13,weight:"700"} } },
          scales:{ x:{ beginAtZero:true, ticks:{precision:0}, grid:{color:GRILLE},
                       title:{ display:true, text:"Nombre de morceaux", color:"#6b7280" } },
                   y:{ ticks:{color:"#1f2533"}, grid:{display:false} } } }
      });

      /* Distribution des genres (camembert, top 7 + Autres) */
      const g = this.genresGraphe;
      new Chart(document.getElementById("chartGenres"), {
        type: "pie",
        data: { labels: g.map(x=>x.nom),
          datasets:[{ data:g.map(x=>x.nb), backgroundColor:g.map(x=>x.couleur), borderColor:"#fff", borderWidth:2 }] },
        options: { responsive:true, maintainAspectRatio:false,
          plugins:{ legend:{display:false},
            title:{ display:true, text:"Distribution des genres musicaux", color:"#374151", font:{size:13,weight:"700"} },
            tooltip:{ callbacks:{ label:c=>` ${c.label} : ${c.parsed} morceau(x)` } } } }
      });
    },
  };
}

if (typeof document !== "undefined") {
  document.addEventListener("alpine:init", () => window.Alpine.data("spotistat", composantSpotistat));
}
if (typeof module !== "undefined" && module.exports) module.exports = composantSpotistat;
