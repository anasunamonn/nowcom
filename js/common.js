(function () {
  var base = document.querySelector('meta[name="base-path"]');
  var basePath = base ? base.getAttribute('content') || '' : '';

  function nav() {
    var nav = document.getElementById('main-nav');
    if (!nav) return;
    var items = [
      { href: basePath + 'worklist.html', text: '컴퓨터 렌탈' },
      { href: basePath + 'qa.html', text: '견적문의' },
      { href: basePath + 'pds.html', text: '기술지원' },
      { href: basePath + 'print.html', text: '제품 리뷰' }
    ];
    nav.innerHTML = items.map(function (i) {
      return '<a href="' + i.href + '">' + i.text + '</a>';
    }).join('');
  }

  function year() {
    var el = document.getElementById('year');
    if (el) el.textContent = new Date().getFullYear();
  }

  function loadSiteImages(callback) {
    if (typeof fetch === 'undefined') {
      if (callback) callback(null);
      return;
    }
    fetch((basePath || '') + 'api/site-images')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(callback)
      .catch(function () { if (callback) callback(null); });
  }

  window.nowcom = {
    basePath: basePath,
    loadSiteImages: loadSiteImages,
    renderSlider: function (containerId, data) {
      var container = document.getElementById(containerId);
      if (!container || !data || !data.slider || !data.slider.length) return;
      container.innerHTML = data.slider.map(function (s) {
        var link = s.link || '#';
        return '<div class="slider-card">' +
          '<a href="' + link + '">' +
          '<img src="' + (s.url || '') + '" alt="' + (s.title || '') + '">' +
          '<div class="card-title">' + (s.title || '') + '</div>' +
          '</a></div>';
      }).join('');
    },
    renderGallery: function (containerId, data) {
      var container = document.getElementById(containerId);
      if (!container || !data || !data.gallery || !data.gallery.length) return;
      container.innerHTML = data.gallery.slice(0, 6).map(function (url) {
        return '<div class="gallery-item"><img src="' + (url || '') + '" alt="상품"></div>';
      }).join('');
    },
    renderHeroTitle: function (elId, data) {
      var el = document.getElementById(elId);
      if (!el || !data || !data.heroTitle) return;
      el.textContent = data.heroTitle;
    }
  };

  nav();
  year();
})();
