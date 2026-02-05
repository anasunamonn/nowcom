var path = require('path');
var fs = require('fs');
var express = require('express');
var session = require('cookie-session');
var multer = require('multer');

var app = express();
var DATA_DIR = path.join(__dirname, 'data');
var IMAGES_FILE = path.join(DATA_DIR, 'site-images.json');
var ADMIN_FILE = path.join(DATA_DIR, 'admin.json');
var BOARDS_FILE = path.join(DATA_DIR, 'boards.json');
var UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
var BOARD_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'board');

var BOARD_IDS = ['worklist', 'qa', 'price-list', 'pds', 'print'];

try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch (e) {}
try { fs.mkdirSync(BOARD_UPLOAD_DIR, { recursive: true }); } catch (e) {}
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}

function readImages() {
  try {
    var raw = fs.readFileSync(IMAGES_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return {
      heroTitle: '컴퓨터렌탈은 나우컴',
      slider: [
        { url: '', title: '', link: '#' },
        { url: '', title: '', link: '#' }
      ],
      gallery: ['', '', '', '', '', '']
    };
  }
}

function writeImages(data) {
  fs.writeFileSync(IMAGES_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getAdminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  try {
    var o = JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));
    return o.password || 'admin123';
  } catch (e) {
    return 'admin123';
  }
}

function readBoards() {
  try {
    var raw = fs.readFileSync(BOARDS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    var o = {};
    BOARD_IDS.forEach(function (id) { o[id] = []; });
    return o;
  }
}

function writeBoards(data) {
  fs.writeFileSync(BOARDS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

var storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, UPLOAD_DIR); },
  filename: function (req, file, cb) {
    var ext = (file.originalname && path.extname(file.originalname)) || '.jpg';
    cb(null, 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2) + ext);
  }
});
var upload = multer({ storage: storage });

var boardStorage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, BOARD_UPLOAD_DIR); },
  filename: function (req, file, cb) {
    var ext = (file.originalname && path.extname(file.originalname)) || '.jpg';
    if (!/\.(jpe?g|png|gif|webp)$/i.test(ext)) ext = '.jpg';
    cb(null, 'b-' + Date.now() + '-' + Math.random().toString(36).slice(2) + ext);
  }
});
var imageFilter = function (req, file, cb) {
  var ok = /^image\/(jpeg|jpg|png|gif|webp)$/i.test(file.mimetype);
  cb(null, !!ok);
};
var boardUpload = multer({ storage: boardStorage, fileFilter: imageFilter, limits: { fileSize: 5 * 1024 * 1024 } });

app.use(express.json());
app.use(session({
  name: 'nowcom_session',
  keys: [process.env.SESSION_SECRET || 'nowcom-secret-change-in-production'],
  maxAge: 24 * 60 * 60 * 1000,
  sameSite: 'lax',
  httpOnly: true,
  secure: false  // localhost에서는 false, HTTPS 사용 시 true로 변경
}));

app.use('/uploads', express.static(UPLOAD_DIR));

// 게시판 글쓰기용 이미지 업로드 (경로를 /api/board/:id 와 구분하기 위해 upload-board-image 사용)
app.post('/api/upload-board-image', boardUpload.single('image'), function (req, res) {
  if (!req.file) return res.status(400).json({ ok: false, error: '이미지 파일을 선택하세요.' });
  res.json({ ok: true, url: '/uploads/board/' + req.file.filename });
});

// 서버 연결 확인용 (브라우저에서 http://localhost:3000/api/ping 로 테스트)
app.get('/api/ping', function (req, res) {
  res.json({ ok: true, message: '서버 연결됨' });
});

app.get('/api/site-images', function (req, res) {
  res.json(readImages());
});

app.put('/api/site-images', function (req, res) {
  if (!req.session || !req.session.admin) {
    return res.status(401).json({ ok: false, error: '로그인이 필요합니다.' });
  }
  var body = req.body || {};
  var data = {
    heroTitle: body.heroTitle || readImages().heroTitle,
    slider: Array.isArray(body.slider) ? body.slider.slice(0, 2) : readImages().slider,
    gallery: Array.isArray(body.gallery) ? body.gallery.slice(0, 6) : readImages().gallery
  };
  writeImages(data);
  res.json({ ok: true });
});

app.post('/api/login', function (req, res) {
  var pwd = (req.body && req.body.password) || '';
  var expected = getAdminPassword();
  if (pwd === expected) {
    req.session.admin = true;
    return res.json({ ok: true });
  }
  res.status(401).json({ ok: false, error: '비밀번호가 올바르지 않습니다.' });
});

app.post('/api/logout', function (req, res) {
  req.session = null;
  res.json({ ok: true });
});

app.get('/api/check-auth', function (req, res) {
  if (req.session && req.session.admin) return res.json({ ok: true });
  res.json({ ok: false });
});

app.post('/api/upload', upload.single('image'), function (req, res) {
  if (!req.session || !req.session.admin) {
    return res.status(401).json({ ok: false, error: '로그인이 필요합니다.' });
  }
  if (!req.file) return res.status(400).json({ error: '파일이 없습니다.' });
  res.json({ url: '/uploads/' + req.file.filename });
});

// 게시판 API (비공개 글도 목록에 포함, 단 상세보기는 관리자만)
app.get('/api/board/:boardId', function (req, res) {
  var boardId = req.params.boardId;
  if (BOARD_IDS.indexOf(boardId) === -1) return res.status(404).json({ error: '게시판 없음' });
  var boards = readBoards();
  var list = boards[boardId] || [];
  // 모든 글을 목록에 포함 (isPublic 정보와 함께)
  var posts = list.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
  res.json({ posts: posts });
});

app.post('/api/board/:boardId', function (req, res) {
  try {
    var boardId = req.params.boardId;
    console.log('POST /api/board/' + boardId + ' 요청 받음');
    if (BOARD_IDS.indexOf(boardId) === -1) return res.status(404).json({ ok: false, error: '게시판 없음' });
    var body = req.body || {};
    var title = (body.title || '').trim();
    var author = (body.author || '').trim();
    var content = (body.content || '').trim();
    var images = Array.isArray(body.images) ? body.images.filter(function (u) { return u && typeof u === 'string'; }) : [];
    if (!title) return res.status(400).json({ ok: false, error: '제목을 입력하세요.' });
    var isAdmin = req.session && req.session.admin;
    var post = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      title: title,
      author: author || '익명',
      content: content,
      images: images,
      date: new Date().toISOString(),
      isPublic: false  // 모든 글은 기본 비공개, 관리자가 공개 처리
    };
    var boards = readBoards();
    if (!Array.isArray(boards[boardId])) boards[boardId] = [];
    boards[boardId].push(post);
    writeBoards(boards);
    res.json({ ok: true, id: post.id, isPublic: post.isPublic });
  } catch (err) {
    console.error('POST /api/board error:', err);
    res.status(500).json({ ok: false, error: '서버 오류: ' + (err.message || '') });
  }
});

app.get('/api/board/:boardId/:postId', function (req, res) {
  var boardId = req.params.boardId;
  var postId = req.params.postId;
  // #region agent log
  var debugLog1 = {location:'server.js:GET-post',message:'글 상세 요청',data:{boardId:boardId,postId:postId,hasSession:!!req.session,isAdmin:!!(req.session&&req.session.admin)},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1-H2'};
  console.log('[DEBUG]', JSON.stringify(debugLog1));
  try { require('fs').appendFileSync(__dirname + '/debug.log', JSON.stringify(debugLog1)+'\n'); } catch(e){ console.log('로그 쓰기 실패:', e.message); }
  // #endregion
  if (BOARD_IDS.indexOf(boardId) === -1) return res.status(404).json({ error: '게시판 없음' });
  var boards = readBoards();
  var list = boards[boardId] || [];
  var post = list.find(function (p) { return p.id === postId; });
  if (!post) return res.status(404).json({ error: '글 없음' });
  var isAdmin = req.session && req.session.admin;
  // #region agent log
  var debugLog2 = {location:'server.js:GET-post-check',message:'비공개 체크',data:{postId:postId,isPublic:post.isPublic,isAdmin:isAdmin,willBlock:(!post.isPublic && !isAdmin)},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1-H2'};
  console.log('[DEBUG]', JSON.stringify(debugLog2));
  try { require('fs').appendFileSync(__dirname + '/debug.log', JSON.stringify(debugLog2)+'\n'); } catch(e){ console.log('로그 쓰기 실패:', e.message); }
  // #endregion
  if (!post.isPublic && !isAdmin) {
    // #region agent log
    var debugLog3 = {location:'server.js:GET-post-403',message:'비공개 차단됨',data:{postId:postId},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1'};
    console.log('[DEBUG]', JSON.stringify(debugLog3));
    try { require('fs').appendFileSync(__dirname + '/debug.log', JSON.stringify(debugLog3)+'\n'); } catch(e){ console.log('로그 쓰기 실패:', e.message); }
    // #endregion
    return res.status(403).json({ error: '비공개 글입니다.' });
  }
  // #region agent log
  var debugLog4 = {location:'server.js:GET-post-200',message:'글 반환',data:{postId:postId,isPublic:post.isPublic},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1-H2'};
  console.log('[DEBUG]', JSON.stringify(debugLog4));
  try { require('fs').appendFileSync(__dirname + '/debug.log', JSON.stringify(debugLog4)+'\n'); } catch(e){ console.log('로그 쓰기 실패:', e.message); }
  // #endregion
  res.json(post);
});

app.patch('/api/board/:boardId/:postId', function (req, res) {
  console.log('PATCH 요청:', req.params.boardId, req.params.postId, 'admin:', !!(req.session && req.session.admin), 'body:', req.body);
  if (!req.session || !req.session.admin) {
    console.log('PATCH 실패: 관리자 세션 없음');
    return res.status(401).json({ ok: false, error: '관리자만 수정할 수 있습니다.' });
  }
  var boardId = req.params.boardId;
  var postId = req.params.postId;
  if (BOARD_IDS.indexOf(boardId) === -1) return res.status(404).json({ error: '게시판 없음' });
  var boards = readBoards();
  var list = boards[boardId] || [];
  var idx = list.findIndex(function (p) { return p.id === postId; });
  if (idx === -1) return res.status(404).json({ error: '글 없음' });
  var body = req.body || {};
  console.log('PATCH 수정 전:', JSON.stringify(list[idx]));
  if (body.title !== undefined) list[idx].title = (body.title || '').trim() || list[idx].title;
  if (body.author !== undefined) list[idx].author = (body.author || '').trim() || list[idx].author;
  if (body.content !== undefined) list[idx].content = (body.content || '').trim();
  if (body.isPublic !== undefined) list[idx].isPublic = !!body.isPublic;
  console.log('PATCH 수정 후:', JSON.stringify(list[idx]));
  writeBoards(boards);
  res.json({ ok: true });
});

app.delete('/api/board/:boardId/:postId', function (req, res) {
  if (!req.session || !req.session.admin) return res.status(401).json({ ok: false, error: '관리자만 삭제할 수 있습니다.' });
  var boardId = req.params.boardId;
  var postId = req.params.postId;
  if (BOARD_IDS.indexOf(boardId) === -1) return res.status(404).json({ error: '게시판 없음' });
  var boards = readBoards();
  boards[boardId] = (boards[boardId] || []).filter(function (p) { return p.id !== postId; });
  writeBoards(boards);
  res.json({ ok: true });
});

// API가 아닌 요청만 정적 파일로 (API 경로가 static에 잡히지 않도록)
app.use(function (req, res, next) {
  if (req.path.indexOf('/api/') === 0) {
    res.status(404).json({ ok: false, error: 'API 경로 없음: ' + req.method + ' ' + req.path });
    return;
  }
  next();
});
app.use(express.static(__dirname));

var port = process.env.PORT || 3000;
app.listen(port, function () {
  console.log('나우컴 서버: http://localhost:' + port);
  console.log('연결 테스트: http://localhost:' + port + '/api/ping');
  console.log('관리자: http://localhost:' + port + '/admin/login.html (기본 비밀번호: admin123)');
  // #region agent log
  console.log('[DEBUG] 서버 시작됨 - 디버그 로그 활성화');
  try { require('fs').writeFileSync(__dirname + '/debug.log', '{"message":"서버시작","timestamp":' + Date.now() + '}\n'); console.log('[DEBUG] 로그 파일 생성 성공'); } catch(e){ console.log('[DEBUG] 로그 파일 생성 실패:', e.message); }
  // #endregion
});
