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

  // 관리자 로그인 상태 확인 및 헤더 업데이트
  function checkAdminStatus() {
    var topNav = document.querySelector('.top-nav');
    if (!topNav) return;
    
    fetch(basePath + 'api/check-auth', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok) {
          // 관리자 로그인 상태
          topNav.innerHTML = '<span style="color:#2ecc71; margin-right:0.5rem;">● 관리자</span>' +
            '<a href="' + basePath + 'admin/images.html">이미지 수정</a> ' +
            '<a href="' + basePath + 'admin/boards.html">게시판 관리</a> ' +
            '<a href="#" id="global-logout-btn" style="color:#e74c3c;">로그아웃</a>';
          
          var logoutBtn = document.getElementById('global-logout-btn');
          if (logoutBtn) {
            logoutBtn.addEventListener('click', function (e) {
              e.preventDefault();
              fetch(basePath + 'api/logout', { method: 'POST', credentials: 'include' })
                .then(function () {
                  alert('로그아웃 되었습니다.');
                  window.location.reload();
                });
            });
          }
        } else {
          // 비로그인 상태
          topNav.innerHTML = '<a href="' + basePath + 'admin/login.html">관리자</a>';
        }
      })
      .catch(function () {
        // 서버 연결 실패 시 기본 상태 유지
      });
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
  checkAdminStatus();
})();
