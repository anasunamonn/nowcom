(function () {
  var base = document.querySelector('meta[name="base-path"]');
  var basePath = (base ? base.getAttribute('content') : '') || '';
  var boardId = document.body.getAttribute('data-board-id');
  var boardTitle = document.body.getAttribute('data-board-title') || '';

  if (!boardId) return;

  function escapeHtml(s) {
    if (!s) return '';
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    } catch (e) { return iso; }
  }

  function renderList(posts) {
    var tbody = document.getElementById('board-list-body');
    var empty = document.getElementById('board-list-empty');
    if (!tbody) return;
    if (!posts || posts.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center">등록된 글이 없습니다.</td></tr>';
      return;
    }
    var showContent = document.body.getAttribute('data-board-show-content') === '1';
    tbody.innerHTML = posts.map(function (p, i) {
      var num = posts.length - i;
      var privateBadge = p.isPublic ? '' : '<span style="color:#e74c3c; font-size:0.8em; margin-left:0.5em;">[비공개]</span>';
      var row = '<tr><td class="num">' + num + '</td><td class="title">';
      row += '<a href="' + basePath + 'view.html?board=' + encodeURIComponent(boardId) + '&id=' + encodeURIComponent(p.id) + '">' + escapeHtml(p.title) + '</a>' + privateBadge;
      row += '</td><td class="author">' + escapeHtml(p.author) + '</td><td class="date">' + formatDate(p.date) + '</td></tr>';
      return row;
    }).join('');
  }

  var apiUrl = (typeof window !== 'undefined' && (window.location.protocol === 'http:' || window.location.protocol === 'https:'))
    ? (window.location.origin + '/api/board/' + boardId)
    : (basePath + 'api/board/' + boardId);
  fetch(apiUrl)
    .then(function (r) { return r.json(); })
    .then(function (data) { renderList(data.posts || []); })
    .catch(function () { renderList([]); });
})();
