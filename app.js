/**
 * App Controller for 靈境礦典 · Astral Mineral Codex (Real Photos + Museum 3D Scans)
 */
(function () {
  const CHAKRAS = [
    { id: "全部", label: "全部礦石", color: "#dfc084" },
    { id: "頂輪", label: "頂輪 Crown", color: "#c49bff" },
    { id: "眉心輪", label: "眉心輪 Third Eye", color: "#6d78ff" },
    { id: "喉輪", label: "喉輪 Throat", color: "#4cc9ff" },
    { id: "心輪", label: "心輪 Heart", color: "#ff99b8" },
    { id: "太陽神經叢", label: "太陽神經叢 Solar", color: "#ffc845" },
    { id: "臍輪", label: "臍輪 Sacral", color: "#ff8a3d" },
    { id: "海底輪", label: "海底輪 Root", color: "#d45555" }
  ];

  let activeChakra = "全部";
  let searchQuery = "";
  let filteredList = [...CRYSTALS_DATA];
  let currentIndex = 0;

  // DOM refs
  const chakraBar = document.getElementById("chakra-bar");
  const crystalGrid = document.getElementById("crystal-grid");
  const searchInput = document.getElementById("search-input");
  const resultCount = document.getElementById("result-count");
  const oracleBtn = document.getElementById("oracle-btn");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalDialog = document.getElementById("modal-dialog");
  const modalClose = document.getElementById("modal-close");
  const oracleBanner = document.getElementById("oracle-banner");

  const mode3dBtn = document.getElementById("mode-3d-btn");
  const modePhotoBtn = document.getElementById("mode-photo-btn");
  const sketchfabIframe = document.getElementById("sketchfab-iframe");
  const photoView = document.getElementById("photo-view");
  const photoImg = document.getElementById("detail-photo-img");
  const stageCredit = document.getElementById("stage-credit");

  const tabSpiritualBtn = document.getElementById("tab-spiritual-btn");
  const tabScienceBtn = document.getElementById("tab-science-btn");
  const panelSpiritual = document.getElementById("panel-spiritual");
  const panelScience = document.getElementById("panel-science");

  const prevBtn = document.getElementById("prev-crystal-btn");
  const nextBtn = document.getElementById("next-crystal-btn");

  function renderChakraBar() {
    chakraBar.innerHTML = CHAKRAS.map((c) => `
      <button class="chakra-pill ${activeChakra === c.id ? "active" : ""}" data-chakra="${c.id}">
        <span class="chakra-dot" style="background:${c.color}; color:${c.color};"></span>
        <span>${c.label}</span>
      </button>
    `).join("");

    chakraBar.querySelectorAll(".chakra-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeChakra = btn.dataset.chakra;
        renderChakraBar();
        applyFilters();
      });
    });
  }

  function applyFilters() {
    const q = searchQuery.trim().toLowerCase();
    filteredList = CRYSTALS_DATA.filter((item) => {
      const matchChakra =
        activeChakra === "全部" ||
        item.chakras.includes(activeChakra) ||
        item.chakras.includes("全脈輪");

      if (!matchChakra) return false;
      if (!q) return true;

      const haystack = [
        item.name,
        item.englishName,
        item.subtitle,
        item.shortDesc,
        ...item.chakras,
        ...item.keywords,
        item.element,
        item.zodiac,
        item.science.crystalSystem
      ].join(" ").toLowerCase();

      return haystack.includes(q);
    });

    resultCount.textContent = `顯示 ${filteredList.length} / ${CRYSTALS_DATA.length} 種靈性礦石`;
    renderGrid();
  }

  function renderGrid() {
    if (filteredList.length === 0) {
      crystalGrid.innerHTML = `
        <div class="empty-state">
          <p>找不到符合「${escapeHtml(searchQuery)}」的礦石，試試搜尋「療癒」、「豐盛」、「靜心」或切換脈輪分類。</p>
        </div>
      `;
      return;
    }

    crystalGrid.innerHTML = filteredList.map((c) => `
      <article class="crystal-card" data-id="${c.id}" style="--card-accent:${c.accentColor};">
        <div class="card-media">
          <span class="card-3d-badge">✦ 實物 3D 掃描</span>
          <img src="${c.image}" alt="${c.name} ${c.englishName}" loading="lazy" />
          <div class="card-chakra-tags">
            ${c.chakras.map((ch) => `<span class="mini-pill">${ch}</span>`).join("")}
          </div>
        </div>
        <div class="card-body">
          <div class="card-header-row">
            <h3 class="card-title">${c.name}</h3>
            <span class="card-en">${c.englishName}</span>
          </div>
          <div class="card-subtitle">${c.subtitle}</div>
          <p class="card-desc">${c.shortDesc}</p>
          <div class="card-keywords">
            ${c.keywords.map((k) => `<span class="keyword-chip">#${k}</span>`).join("")}
          </div>
        </div>
      </article>
    `).join("");

    crystalGrid.querySelectorAll(".crystal-card").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = CRYSTALS_DATA.findIndex((item) => item.id === card.dataset.id);
        openModal(idx, false);
      });
    });
  }

  function setStageMode(mode) {
    if (mode === "3d") {
      mode3dBtn.classList.add("active");
      modePhotoBtn.classList.remove("active");
      photoView.classList.remove("active");
    } else {
      modePhotoBtn.classList.add("active");
      mode3dBtn.classList.remove("active");
      photoView.classList.add("active");
    }
  }

  function setDetailTab(tab) {
    if (tab === "spiritual") {
      tabSpiritualBtn.classList.add("active");
      tabScienceBtn.classList.remove("active");
      panelSpiritual.classList.add("active");
      panelScience.classList.remove("active");
    } else {
      tabScienceBtn.classList.add("active");
      tabSpiritualBtn.classList.remove("active");
      panelScience.classList.add("active");
      panelSpiritual.classList.remove("active");
    }
  }

  function buildSketchfabEmbedUrl(uid) {
    return `https://sketchfab.com/models/${uid}/embed?autostart=1&autospin=0.2&ui_theme=default&ui_hint=2`;
  }

  function openModal(index, isOracle = false) {
    currentIndex = (index + CRYSTALS_DATA.length) % CRYSTALS_DATA.length;
    const c = CRYSTALS_DATA[currentIndex];

    modalDialog.style.setProperty("--modal-accent", c.accentColor);
    oracleBanner.classList.toggle("show", isOracle);

    document.getElementById("detail-title").textContent = c.name;
    document.getElementById("detail-en").textContent = c.englishName;
    document.getElementById("detail-subtitle").textContent = c.subtitle;
    photoImg.src = c.image;
    photoImg.alt = `${c.name} ${c.englishName}`;

    // Load authentic photogrammetry 3D scan from Sketchfab
    sketchfabIframe.src = buildSketchfabEmbedUrl(c.sketchfabId);
    stageCredit.innerHTML = `
      <span>3D 實物掃描：${escapeHtml(c.sketchfabCredit)}（左鍵拖曳旋轉 · 滾輪縮放）</span>
      <a href="https://sketchfab.com/3d-models/${c.sketchfabId}" target="_blank" rel="noopener noreferrer">在 Sketchfab 全螢幕檢視 ↗</a>
    `;

    // Populate Spiritual Tab
    panelSpiritual.innerHTML = `
      <div class="meta-grid">
        <div class="meta-box">
          <div class="meta-label">對應脈輪</div>
          <div class="meta-value">${c.chakras.join(" · ")}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">對應元素</div>
          <div class="meta-value">${c.element}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">共鳴星座</div>
          <div class="meta-value">${c.zodiac}</div>
        </div>
      </div>

      <div class="card-keywords" style="margin-bottom: 18px;">
        ${c.keywords.map((k) => `<span class="keyword-chip" style="border-color:rgba(164,136,94,0.32); background:#faf4e8; color:#5a4122;">✦ ${k}</span>`).join("")}
      </div>

      <div class="info-block">
        <h4>✧ 靈性能量特性</h4>
        <p>${c.spiritual.energyProfile}</p>
      </div>

      <div class="affirmation-card">
        <div style="font-size:0.74rem; color:var(--gold); letter-spacing:0.12em; margin-bottom:4px;">今日共鳴肯定語</div>
        ${c.spiritual.affirmation}
      </div>

      <div class="info-block">
        <h4>✧ 冥想與日常擺放</h4>
        <p>${c.spiritual.meditation}</p>
      </div>

      <div class="info-block">
        <h4>✧ 淨化與充能方式</h4>
        <p>${c.spiritual.cleansing}</p>
        <div class="caution-note"><strong>養護提醒：</strong>${c.spiritual.caution}</div>
      </div>
    `;

    // Populate Earth Science Tab
    const hardnessPct = Math.min(100, (c.science.hardness / 10) * 100);
    panelScience.innerHTML = `
      <div class="science-grid">
        <div class="science-item full">
          <div class="meta-label">化學成分</div>
          <div class="meta-value">${c.science.formula}</div>
        </div>
        <div class="science-item full">
          <div class="meta-label">晶系與晶形習性</div>
          <div class="meta-value">${c.science.crystalSystem}</div>
        </div>
        <div class="science-item">
          <div class="meta-label">莫氏硬度 (Mohs)</div>
          <div class="hardness-bar-wrap">
            <span class="meta-value">${c.science.hardness} / 10</span>
            <div class="hardness-track"><div class="hardness-fill" style="width:${hardnessPct}%;"></div></div>
          </div>
        </div>
        <div class="science-item">
          <div class="meta-label">比重</div>
          <div class="meta-value">${c.science.specificGravity}</div>
        </div>
        <div class="science-item full">
          <div class="meta-label">光澤與透明度</div>
          <div class="meta-value">${c.science.luster}</div>
        </div>
        <div class="science-item full">
          <div class="meta-label">主要產地</div>
          <div class="meta-value">${c.science.origins}</div>
        </div>
      </div>

      <div class="info-block">
        <h4>✧ 地質成因與地科補充</h4>
        <p>${c.science.geology}</p>
      </div>
    `;

    const prevCrystal = CRYSTALS_DATA[(currentIndex - 1 + CRYSTALS_DATA.length) % CRYSTALS_DATA.length];
    const nextCrystal = CRYSTALS_DATA[(currentIndex + 1) % CRYSTALS_DATA.length];
    prevBtn.textContent = `← ${prevCrystal.name}`;
    nextBtn.textContent = `${nextCrystal.name} →`;

    modalOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
    setDetailTab("spiritual");
    setStageMode("3d");
  }

  function closeModal() {
    modalOverlay.classList.remove("open");
    document.body.style.overflow = "";
    // Stop WebGL iframe rendering when closed to save GPU resources
    sketchfabIframe.src = "about:blank";
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  // Event listeners
  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    applyFilters();
  });

  oracleBtn.addEventListener("click", () => {
    const randomIdx = Math.floor(Math.random() * CRYSTALS_DATA.length);
    openModal(randomIdx, true);
  });

  modalClose.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  window.addEventListener("keydown", (e) => {
    if (!modalOverlay.classList.contains("open")) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "ArrowLeft") openModal(currentIndex - 1, false);
    if (e.key === "ArrowRight") openModal(currentIndex + 1, false);
  });

  mode3dBtn.addEventListener("click", () => setStageMode("3d"));
  modePhotoBtn.addEventListener("click", () => setStageMode("photo"));

  tabSpiritualBtn.addEventListener("click", () => setDetailTab("spiritual"));
  tabScienceBtn.addEventListener("click", () => setDetailTab("science"));

  prevBtn.addEventListener("click", () => openModal(currentIndex - 1, false));
  nextBtn.addEventListener("click", () => openModal(currentIndex + 1, false));

  // Boot
  renderChakraBar();
  applyFilters();
})();
